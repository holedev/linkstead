import type { Hono } from "hono";
import { checkChosenCode, generateCode, isWellFormedCode, normalizeCode } from "../../domain/link-code";
import { checkLinkPassword, hashLinkPassword } from "../../domain/link-password";
import { MAX_PREVIEW_DESCRIPTION, MAX_PREVIEW_TITLE, readPreview } from "../../domain/preview";
import { isRedirectType } from "../../domain/redirect";
import { isExempt, warnsVisitors } from "../../domain/safety";
import { checkTarget } from "../../domain/target";
import type { AppContext, AppDeps, AppEnv } from "../context";
import { fetchPage as fetchRealPage } from "../fetch-page";
import { positiveInt, readJson, text } from "../http";
import { activeSafetyCheck, isListedUnsafe, type SafetyCheck } from "../safety";
import type { Author, HistoryEntry, LinkRecord, NewLink, Store, VisitSource } from "../store";
import { compareVisits, LINK_SPLITS } from "./visit-compare";

const MAX_NAME = 200;
const MAX_NOTE = 1000;
const GENERATE_ATTEMPTS = 5;
/** A preview with nothing set by hand: every part follows the Target. */
const NO_PREVIEW = { previewDescription: "", previewImage: "", previewTitle: "" };

type Creator = { unitId: number; accountId: number | null; apiKeyId: number | null };

/**
 * Which Unit a request is about, and on whose behalf. An API Key has one Unit and cannot name
 * another; a person names theirs and must belong to it - being a System Administrator is not
 * membership, they add themselves like anybody else.
 */
const resolveCreator = async (c: AppContext, store: Store, requested: unknown): Promise<Creator | Response> => {
  const actor = c.get("actor");
  if (!actor) {
    return c.json({ error: "not-signed-in" }, 401);
  }
  if (actor.kind === "key") {
    return { accountId: null, apiKeyId: actor.apiKeyId, unitId: actor.unitId };
  }
  const unitId = positiveInt(String(requested ?? ""));
  if (!unitId) {
    return c.json({ error: "unit-required" }, 422);
  }
  if (!(await store.findRole(actor.accountId, unitId))) {
    return c.json({ error: "forbidden" }, 403);
  }
  return { accountId: actor.accountId, apiKeyId: null, unitId };
};

/**
 * What a Link is shown with besides its row: the address it lives at, and whether the Safety Check
 * runs now - while it does not, no mark is shown, since nobody keeps it up to date.
 */
type LinkView = { origin: string; checking: boolean };

const linkView = async (c: AppContext, store: Store, checkSafety: SafetyCheck | undefined): Promise<LinkView> => ({
  checking: (await activeSafetyCheck(store, checkSafety)) !== undefined,
  origin: new URL(c.req.url).origin
});

const present = (link: LinkRecord, { origin, checking }: LinkView) => ({
  archived: link.archivedAt !== null,
  code: link.code,
  createdAt: link.createdAt.toISOString(),
  disabledBySystem: link.disabledBySystem,
  enabled: link.enabled,
  /** When it stops opening, or null for never. */
  expiresAt: link.expiresAt?.toISOString() ?? null,
  groupId: link.groupId,
  /** Whether visitors must give a password first. The password itself is never sent back. */
  hasPassword: link.passwordHash !== null,
  logoChoice: link.logoChoice,
  logoScale: link.logoScale,
  name: link.name,
  note: link.note,
  /** Whether a Trailing Path, and the visitor's query, are carried on to the Target (ADR-0013). */
  pathForwarding: link.pathForwarding,
  preview: { description: link.previewDescription, image: link.previewImage, title: link.previewTitle },
  qrShape: link.qrShape,
  /** What it answers with when it sends visitors on: 301, 302, 307 or 308 (ADR-0009). */
  redirectType: link.redirectType,
  /** A System Administrator vouched for this very Target (ADR-0010): visitors are not warned. */
  safetyExempt: isExempt(link),
  target: link.target,
  unitId: link.unitId,
  /** Since when the Safety Check has found the Target listed as unsafe, or null - also while it is off. */
  unsafeSince: checking ? (link.unsafeSince?.toISOString() ?? null) : null,
  url: `${origin}/${link.code}`,
  visits: link.visits,
  /** Whether visitors meet the warning instead of the Target now. */
  warnsVisitors: warnsVisitors(link, checking)
});

type Access = { passwordHash?: string | null; expiresAt?: Date | null };

/** The password and expiry a request asks for, checked; `undefined` parts are left as they are. */
const readAccess = async (
  body: Record<string, unknown>,
  at: Date
): Promise<Access | { error: string; problem?: string }> => {
  const access: Access = {};
  if (body.password === null || body.password === "") {
    access.passwordHash = null;
  } else if (typeof body.password === "string") {
    const problem = checkLinkPassword(body.password);
    if (problem) {
      return { error: "bad-password", problem };
    }
    access.passwordHash = await hashLinkPassword(body.password);
  }
  if (body.expiresAt === null) {
    access.expiresAt = null;
  } else if (body.expiresAt !== undefined) {
    const expiresAt = typeof body.expiresAt === "string" ? new Date(body.expiresAt) : null;
    if (!expiresAt || Number.isNaN(expiresAt.getTime())) {
      return { error: "bad-expiry", problem: "not-a-date" };
    }
    if (expiresAt <= at) {
      return { error: "bad-expiry", problem: "in-the-past" };
    }
    access.expiresAt = expiresAt;
  }
  return access;
};

/** One side of where Visits came from, most first. "" is "not known". */
const sourcesOf = (sources: VisitSource[], kind: VisitSource["kind"]) =>
  sources.filter((source) => source.kind === kind).map(({ value, count }) => ({ count, value }));

const presentEntry = (entry: HistoryEntry) => ({ ...entry, at: entry.at.toISOString() });

type Reach = {
  link: LinkRecord;
  by: Author;
  /** The request comes from a System Administrator: a switch-off of theirs only they undo. */
  asSystem: boolean;
};

type ReachOptions = {
  /** Lets a System Administrator through without membership - for switching off and on only. */
  systemAdmin?: boolean;
  /** Refuses an API Key: the request is not one of the six things the API does. */
  peopleOnly?: boolean;
  /** Lets a deleted Link through - for a System Administrator's lookup only. Otherwise it is unknown. */
  deleted?: boolean;
};

/**
 * The Link in the path, if whoever is asking may act on it: a Member of the Unit that owns
 * it, or that Unit's API Key.
 */
const reachLink = async (c: AppContext, store: Store, options: ReachOptions = {}): Promise<Reach | Response> => {
  const actor = c.get("actor");
  if (!actor) {
    return c.json({ error: "not-signed-in" }, 401);
  }
  const code = normalizeCode(c.req.param("code") ?? "");
  const link = isWellFormedCode(code) ? await store.findLink(code) : null;
  if (!link || (link.deletedAt && !options.deleted)) {
    return c.json({ error: "unknown-link" }, 404);
  }
  if (actor.kind === "key") {
    if (options.peopleOnly || actor.unitId !== link.unitId) {
      return c.json({ error: "forbidden" }, 403);
    }
    return { asSystem: false, by: { accountId: null, apiKeyId: actor.apiKeyId }, link };
  }
  const isMember = (await store.findRole(actor.accountId, link.unitId)) !== null;
  if (!(isMember || (options.systemAdmin && actor.isSystemAdmin))) {
    return c.json({ error: "forbidden" }, 403);
  }
  return { asSystem: actor.isSystemAdmin, by: { accountId: actor.accountId, apiKeyId: null }, link };
};

type LinkFields = Omit<NewLink, "code">;

/** The parts of a new Link that do not depend on its code, or what is wrong with them. */
const readFields = (
  body: Record<string, unknown> | null,
  creator: Creator,
  ownHost: string
): LinkFields | { error: string; problem?: string } => {
  const name = text(body?.name);
  const note = text(body?.note);
  const target = text(body?.target);
  if (!name || name.length > MAX_NAME) {
    return { error: "bad-name" };
  }
  if (note.length > MAX_NOTE) {
    return { error: "bad-note" };
  }
  const problem = checkTarget(target, [ownHost]);
  if (problem) {
    return { error: "bad-target", problem };
  }
  // Left out, the Link takes the default, 302.
  const redirectType = body?.redirectType;
  if (redirectType !== undefined && !isRedirectType(redirectType)) {
    return { error: "bad-redirect" };
  }
  // Left out, the Link does not forward a Trailing Path (ADR-0013).
  const pathForwarding = body?.pathForwarding;
  if (pathForwarding !== undefined && typeof pathForwarding !== "boolean") {
    return { error: "bad-forwarding" };
  }
  return {
    createdByAccountId: creator.accountId,
    createdByApiKeyId: creator.apiKeyId,
    name,
    note,
    target,
    unitId: creator.unitId,
    ...(redirectType === undefined ? {} : { redirectType }),
    ...(pathForwarding === undefined ? {} : { pathForwarding })
  };
};

/** A generated code can collide or land on a reserved word; both are rare, so it tries again. */
const createWithGeneratedCode = async (store: Store, fields: LinkFields): Promise<LinkRecord | null> => {
  for (let attempt = 0; attempt < GENERATE_ATTEMPTS; attempt += 1) {
    const code = generateCode();
    if (await store.isReservedCode(code)) {
      continue;
    }
    const link = await store.createLink({ ...fields, code });
    if (link) {
      return link;
    }
  }
  return null;
};

/**
 * Whether a person asked to keep a Target the Safety Check lists (ADR-0010): the Link is then
 * saved already unsafe, warning its visitors until a System Administrator exempts it. Never for an
 * API Key, which is only ever refused.
 */
const savesUnsafe = (body: Record<string, unknown> | null, by: { apiKeyId: number | null }): boolean =>
  body?.saveUnsafe === true && by.apiKeyId === null;

/**
 * A Target on its way in, as the Safety Check sees it: whether the check runs now, whether it lists
 * the Target, and whether that refuses it - it does, unless a person chose to keep it.
 */
const screenTarget = async (
  { store, checkSafety }: { store: Store; checkSafety?: SafetyCheck },
  target: string,
  body: Record<string, unknown> | null,
  by: { apiKeyId: number | null }
) => {
  const check = await activeSafetyCheck(store, checkSafety);
  const listed = await isListedUnsafe(check, target);
  return { checking: check !== undefined, listed, refused: listed && !savesUnsafe(body, by) };
};

/**
 * Writes a change of Target, unless the Target is no longer the one the caller was shown when it
 * confirmed (`expectedTarget`) - somebody else changed it first. False then, and nothing is written.
 */
const changeIfUnmoved = async (
  store: Store,
  body: Record<string, unknown> | null,
  change: Parameters<Store["changeTarget"]>[0]
): Promise<boolean> => {
  const expected = typeof body?.expectedTarget === "string" ? body.expectedTarget.trim() : change.oldTarget;
  return expected === change.oldTarget && (await store.changeTarget(change));
};

type CreateDeps = { store: Store; checkSafety?: SafetyCheck; now?: () => Date };

type OpFailure = {
  body: { error: string; problem?: string; target?: string };
  ok: false;
  status: 403 | 404 | 409 | 422 | 503;
};

type OpResult<T> = { ok: true; value: T } | OpFailure;

type PresentedLink = ReturnType<typeof present>;

/**
 * Creates a Link for a creator already known to be allowed, returning a structured outcome shared
 * by the REST route and MCP. `handOut` is a System Administrator giving out a Reserved Code or a
 * code shorter than 3: the administrators' list is skipped, the system's own paths never.
 */
const createLinkOutcome = async (
  { store, checkSafety, now = () => new Date() }: CreateDeps,
  creator: Creator,
  url: URL,
  body: Record<string, unknown> | null,
  handOut = false
): Promise<OpResult<PresentedLink>> => {
  const read = readFields(body, creator, url.hostname);
  if ("error" in read) {
    return { body: read, ok: false, status: 422 };
  }
  const { checking, listed, refused } = await screenTarget({ checkSafety, store }, read.target, body, creator);
  if (refused) {
    return { body: { error: "bad-target", problem: "unsafe" }, ok: false, status: 422 };
  }
  const view = { checking, origin: url.origin };
  /** The new Link as answered - marked first, when it was saved although listed. */
  const created = async (made: LinkRecord): Promise<OpResult<PresentedLink>> => {
    if (!listed) {
      return { ok: true, value: present(made, view) };
    }
    const at = now();
    await store.setLinkUnsafe(made.id, at);
    const by = { accountId: creator.accountId, apiKeyId: null };
    await store.recordSafetyChange({ at, by, change: "saved-unsafe", linkId: made.id, target: made.target });
    return { ok: true, value: present({ ...made, unsafeSince: at }, view) };
  };
  // A Group, if one is named, must be one of the Unit's own.
  const groupId = body?.groupId === undefined || body.groupId === null ? null : positiveInt(String(body.groupId));
  if (groupId === null && body?.groupId !== undefined && body.groupId !== null) {
    return { body: { error: "unknown-group" }, ok: false, status: 422 };
  }
  if (groupId !== null && !(await store.findGroup(creator.unitId, groupId))) {
    return { body: { error: "unknown-group" }, ok: false, status: 422 };
  }
  const fields = { ...read, groupId };

  const chosen = normalizeCode(text(body?.code));
  if (!chosen) {
    const generated = await createWithGeneratedCode(store, fields);
    return generated ? created(generated) : { body: { error: "no-code-available" }, ok: false, status: 503 };
  }

  const reserved = !handOut && (await store.isReservedCode(chosen)) ? new Set([chosen]) : undefined;
  const problem = checkChosenCode(chosen, reserved, handOut);
  if (problem) {
    return { body: { error: "bad-code", problem }, ok: false, status: 422 };
  }
  const link = await store.createLink({ ...fields, code: chosen });
  return link ? created(link) : { body: { error: "code-taken" }, ok: false, status: 409 };
};

/** Creates a Link and answers as HTTP JSON. */
const createLink = async (
  c: AppContext,
  deps: CreateDeps,
  creator: Creator,
  body: Record<string, unknown> | null,
  handOut = false
) => {
  const result = await createLinkOutcome(deps, creator, new URL(c.req.url), body, handOut);
  return result.ok ? c.json(result.value, 201) : c.json(result.body, result.status);
};

/**
 * Changes a Link's Target and records who did, returning a structured outcome shared by the REST
 * route and MCP. `expectedTarget` guards against overwriting a concurrent change; MCP requires it
 * so an agent always reads the current Target first (ADR-0014).
 */
const changeTargetOutcome = async (
  { store, checkSafety, now = () => new Date() }: CreateDeps,
  reach: Reach,
  url: URL,
  body: Record<string, unknown> | null,
  { requireExpected = false }: { requireExpected?: boolean } = {}
): Promise<OpResult<PresentedLink>> => {
  const { link, by } = reach;
  if (requireExpected && !text(body?.expectedTarget)) {
    return { body: { error: "bad-target", problem: "expected-target-required" }, ok: false, status: 422 };
  }
  const target = text(body?.target);
  const problem = checkTarget(target, [url.hostname]) || (target === link.target ? "unchanged" : null);
  if (problem) {
    return { body: { error: "bad-target", problem }, ok: false, status: 422 };
  }
  const { checking, listed, refused } = await screenTarget({ checkSafety, store }, target, body, by);
  if (refused) {
    return { body: { error: "bad-target", problem: "unsafe" }, ok: false, status: 422 };
  }
  const at = now();
  const unsafeSince = listed ? at : null;
  const change = { at, by, linkId: link.id, newTarget: target, oldTarget: link.target, unsafeSince };
  if (!(await changeIfUnmoved(store, body, change))) {
    const current = await store.findLink(link.code);
    return { body: { error: "target-changed", target: current?.target ?? link.target }, ok: false, status: 409 };
  }
  if (listed) {
    await store.recordSafetyChange({ at, by, change: "saved-unsafe", linkId: link.id, target });
  }
  // A preview set by hand described the old Target. Asked to, it goes, and the new Target's own
  // title, description and image show instead.
  const cleared = body?.resetPreview === true ? NO_PREVIEW : {};
  if (body?.resetPreview === true) {
    await store.updateLinkPreview(link.id, NO_PREVIEW);
  }
  const after = { ...link, ...cleared, safetyExemptTarget: null, target, unsafeSince };
  return { ok: true, value: present(after, { checking, origin: url.origin }) };
};

/** Switches a Link off and records who did. Shared by the REST route and MCP. */
const disableLinkOutcome = async (
  { store, checkSafety, now = () => new Date() }: CreateDeps,
  reach: Reach,
  origin: string
): Promise<PresentedLink> => {
  const { link, by, asSystem } = reach;
  // A member switching off a Link the administrators already hold changes nothing.
  const bySystem = asSystem || (!link.enabled && link.disabledBySystem);
  await store.setLinkStatus({ at: now(), by, bySystem, enabled: false, linkId: link.id });
  const checking = (await activeSafetyCheck(store, checkSafety)) !== undefined;
  return present({ ...link, disabledBySystem: bySystem, enabled: false }, { checking, origin });
};

/** Switches a Link back on unless a System Administrator switched it off. Shared by REST and MCP. */
const enableLinkOutcome = async (
  { store, checkSafety, now = () => new Date() }: CreateDeps,
  reach: Reach,
  origin: string
): Promise<OpResult<PresentedLink>> => {
  const { link, by, asSystem } = reach;
  if (!link.enabled && link.disabledBySystem && !asSystem) {
    return { body: { error: "disabled-by-system" }, ok: false, status: 403 };
  }
  await store.setLinkStatus({ at: now(), by, bySystem: false, enabled: true, linkId: link.id });
  const checking = (await activeSafetyCheck(store, checkSafety)) !== undefined;
  return { ok: true, value: present({ ...link, disabledBySystem: false, enabled: true }, { checking, origin }) };
};

/** Visits of one Link by day, comparison stretch, split series and sources. Shared by REST and MCP. */
const linkVisitsOutcome = async (
  { store, now = () => new Date() }: Pick<CreateDeps, "store" | "now">,
  linkId: number,
  asked: { days: string | undefined; by: string | undefined }
) => {
  const { timeZone } = await store.getOrganization();
  // `?days=` narrows it to a stretch and adds the one before it; `?by=` splits the days.
  const comparison = await compareVisits(store, { linkId }, asked, { at: now(), splits: LINK_SPLITS, timeZone });
  const since = comparison.since ?? undefined;
  const days = since
    ? (await store.listVisitDaysBy({ linkId, since }, null)).map(({ day, count }) => ({ count, day }))
    : await store.listVisits(linkId);
  const sources = await store.listVisitSources({ linkId, since });
  return {
    ...comparison,
    browsers: sourcesOf(sources, "browser"),
    countries: sourcesOf(sources, "country"),
    days,
    devices: sourcesOf(sources, "device"),
    referrers: sourcesOf(sources, "referrer"),
    total: days.reduce((sum, day) => sum + day.count, 0)
  };
};

const registerLinkRoutes = (
  app: Hono<AppEnv>,
  { store, now = () => new Date(), fetchPage = fetchRealPage, checkSafety }: AppDeps
) => {
  const view = (c: AppContext) => linkView(c, store, checkSafety);

  /** Creates a Link. With no `code`, the system picks one. */
  app.post("/api/links", async (c) => {
    const body = await readJson(c);
    const creator = await resolveCreator(c, store, body?.unitId);
    if (creator instanceof Response) {
      return creator;
    }
    return createLink(c, { checkSafety, now, store }, creator, body);
  });

  /** The Links of one Unit, newest first. */
  app.get("/api/links", async (c) => {
    const creator = await resolveCreator(c, store, c.req.query("unitId"));
    if (creator instanceof Response) {
      return creator;
    }
    const shown = await view(c);
    const links = await store.listLinksByUnit(creator.unitId);
    return c.json({ links: links.map((link) => present(link, shown)) });
  });

  /**
   * One Link, for its page in the UI. A person only: the API Key lists a Unit's Links and that
   * is all it reads (AGENTS.md), so this adds nothing a leaked key could use.
   */
  app.get("/api/links/:code", async (c) => {
    const reach = await reachLink(c, store, { peopleOnly: true });
    if (reach instanceof Response) {
      return reach;
    }
    return c.json(present(reach.link, await view(c)));
  });

  /**
   * Changes a Link's Target and records who did. `expectedTarget` is the Target the caller was shown
   * when confirming; if it has changed since, nothing is written and the answer says what it is now.
   * `resetPreview: true` also drops the share preview set by hand, which described the old Target.
   * A Safety Exemption ends with the old Target; `saveUnsafe: true` keeps a listed one (ADR-0010).
   */
  app.put("/api/links/:code/target", async (c) => {
    const reach = await reachLink(c, store);
    if (reach instanceof Response) {
      return reach;
    }
    const result = await changeTargetOutcome({ checkSafety, now, store }, reach, new URL(c.req.url), await readJson(c));
    return result.ok ? c.json(result.value) : c.json(result.body, result.status);
  });

  /**
   * Changes the Redirect Type the Link answers with, and records who did (ADR-0009). People only:
   * an API Key chooses it when it creates a Link, and that is all - the API stays at its six things.
   */
  app.put("/api/links/:code/redirect", async (c) => {
    const reach = await reachLink(c, store, { peopleOnly: true });
    if (reach instanceof Response) {
      return reach;
    }
    const { link, by } = reach;
    const redirectType = (await readJson(c))?.redirectType;
    if (!isRedirectType(redirectType)) {
      return c.json({ error: "bad-redirect" }, 422);
    }
    // The same type again changes nothing and records nothing.
    await store.setLinkRedirect({ at: now(), by, linkId: link.id, type: redirectType });
    return c.json(present({ ...link, redirectType }, await view(c)));
  });

  /**
   * Switches the Link's Path Forwarding, and records who did (ADR-0013). People only, as with the
   * Redirect Type: an API Key chooses it when it creates a Link, and that is all.
   */
  app.put("/api/links/:code/forwarding", async (c) => {
    const reach = await reachLink(c, store, { peopleOnly: true });
    if (reach instanceof Response) {
      return reach;
    }
    const { link, by } = reach;
    const enabled = (await readJson(c))?.enabled;
    if (typeof enabled !== "boolean") {
      return c.json({ error: "bad-forwarding" }, 422);
    }
    // The same state again changes nothing and records nothing.
    await store.setLinkForwarding({ at: now(), by, enabled, linkId: link.id });
    return c.json(present({ ...link, pathForwarding: enabled }, await view(c)));
  });

  /** Sorts the Link into one of its Unit's Group, or into none with `groupId: null`. */
  app.put("/api/links/:code/group", async (c) => {
    const reach = await reachLink(c, store, { peopleOnly: true });
    if (reach instanceof Response) {
      return reach;
    }
    const { link } = reach;
    const raw = (await readJson(c))?.groupId;
    const groupId = raw === null ? null : positiveInt(String(raw ?? ""));
    if (raw !== null && !(groupId && (await store.findGroup(link.unitId, groupId)))) {
      return c.json({ error: "unknown-group" }, 422);
    }
    await store.setLinkGroup(link.id, groupId);
    return c.json(present({ ...link, groupId }, await view(c)));
  });

  /**
   * Rewords the Link Name and its note - what the Link is for, in its Unit's own words. For
   * people only: it is not one of the things the API does. The Link Code never changes.
   */
  app.put("/api/links/:code/details", async (c) => {
    const reach = await reachLink(c, store, { peopleOnly: true });
    if (reach instanceof Response) {
      return reach;
    }
    const { link } = reach;
    const body = await readJson(c);
    const name = text(body?.name);
    // A note left out of the request is kept; an empty one clears it.
    const note = typeof body?.note === "string" ? body.note.trim() : link.note;
    if (!name || name.length > MAX_NAME) {
      return c.json({ error: "bad-name" }, 422);
    }
    if (note.length > MAX_NOTE) {
      return c.json({ error: "bad-note" }, 422);
    }
    await store.updateLinkDetails(link.id, name, note);
    return c.json(present({ ...link, name, note }, await view(c)));
  });

  /**
   * How the Link looks when pasted into a chat or a post: what it sets itself, and what its Target's
   * page says, which fills whatever it leaves empty. For people: not one of the API's six things.
   */
  app.get("/api/links/:code/preview", async (c) => {
    const reach = await reachLink(c, store, { peopleOnly: true });
    if (reach instanceof Response) {
      return reach;
    }
    const { link } = reach;
    // Behind a password the Target's own words are never shown, so they are not read either.
    const page = link.passwordHash ? null : await fetchPage(link.target);
    return c.json({
      fromTarget: page ? readPreview(page.html, page.url) : null,
      own: { description: link.previewDescription, image: link.previewImage, title: link.previewTitle }
    });
  });

  /** Sets the Link's own preview. An empty part goes back to the Target's. */
  app.put("/api/links/:code/preview", async (c) => {
    const reach = await reachLink(c, store, { peopleOnly: true });
    if (reach instanceof Response) {
      return reach;
    }
    const { link } = reach;
    const body = await readJson(c);
    const previewTitle = text(body?.title);
    const previewDescription = text(body?.description);
    const previewImage = text(body?.image);
    if (previewTitle.length > MAX_PREVIEW_TITLE) {
      return c.json({ error: "bad-preview", problem: "title-too-long" }, 422);
    }
    if (previewDescription.length > MAX_PREVIEW_DESCRIPTION) {
      return c.json({ error: "bad-preview", problem: "description-too-long" }, 422);
    }
    if (previewImage && !(URL.canParse(previewImage) && new URL(previewImage).protocol === "https:")) {
      return c.json({ error: "bad-preview", problem: "image-not-https" }, 422);
    }
    const preview = { previewDescription, previewImage, previewTitle };
    await store.updateLinkPreview(link.id, preview);
    return c.json(present({ ...link, ...preview }, await view(c)));
  });

  /**
   * Switches a Link off: it shows the notice from now on, and keeps its Link Code. Switched off by a
   * System Administrator, it stays theirs to switch back on - also when it was already off.
   */
  app.post("/api/links/:code/disable", async (c) => {
    const reach = await reachLink(c, store, { systemAdmin: true });
    if (reach instanceof Response) {
      return reach;
    }
    return c.json(await disableLinkOutcome({ checkSafety, now, store }, reach, new URL(c.req.url).origin));
  });

  app.post("/api/links/:code/enable", async (c) => {
    const reach = await reachLink(c, store, { systemAdmin: true });
    if (reach instanceof Response) {
      return reach;
    }
    const result = await enableLinkOutcome({ checkSafety, now, store }, reach, new URL(c.req.url).origin);
    return result.ok ? c.json(result.value) : c.json(result.body, result.status);
  });

  /**
   * Who may open the Link (ADR-0006): `password` - a string sets it, null or "" removes it - and
   * `expiresAt` - an ISO moment in the future, or null for never. A part left out stays as it is.
   * For people only: it is not one of the API's six things.
   */
  app.put("/api/links/:code/access", async (c) => {
    const reach = await reachLink(c, store, { peopleOnly: true });
    if (reach instanceof Response) {
      return reach;
    }
    const { link } = reach;
    const body = (await readJson(c)) ?? {};
    const access = await readAccess(body, now());
    if ("error" in access) {
      return c.json(access, 422);
    }
    if (access.passwordHash !== undefined) {
      await store.setLinkPassword(link.id, access.passwordHash);
    }
    if (access.expiresAt !== undefined) {
      await store.setLinkExpiry(link.id, access.expiresAt);
    }
    return c.json(
      present(
        {
          ...link,
          expiresAt: access.expiresAt === undefined ? link.expiresAt : access.expiresAt,
          passwordHash: access.passwordHash === undefined ? link.passwordHash : access.passwordHash
        },
        await view(c)
      )
    );
  });

  /**
   * Puts a Link away from the Unit's list, or brings it back. It keeps opening and counting: this
   * is tidying, for any Member, and not one of the API's six things.
   */
  app.post("/api/links/:code/archive", async (c) => {
    const reach = await reachLink(c, store, { peopleOnly: true });
    if (reach instanceof Response) {
      return reach;
    }
    const archivedAt = reach.link.archivedAt ?? now();
    await store.setLinkArchived(reach.link.id, archivedAt);
    return c.json(present({ ...reach.link, archivedAt }, await view(c)));
  });

  app.post("/api/links/:code/unarchive", async (c) => {
    const reach = await reachLink(c, store, { peopleOnly: true });
    if (reach instanceof Response) {
      return reach;
    }
    await store.setLinkArchived(reach.link.id, null);
    return c.json(present({ ...reach.link, archivedAt: null }, await view(c)));
  });

  /**
   * Deletes a Link (ADR-0004): it stops opening and leaves every list, and its Link Code is never
   * given out again. For a Unit Manager of the owning Unit, or a System Administrator - never a
   * API Key, which would make a leaked key able to break what is printed.
   */
  app.delete("/api/links/:code", async (c) => {
    const reach = await reachLink(c, store, { peopleOnly: true, systemAdmin: true });
    if (reach instanceof Response) {
      return reach;
    }
    const actor = c.get("actor");
    if (actor?.kind !== "account") {
      return c.json({ error: "forbidden" }, 403);
    }
    const role = await store.findRole(actor.accountId, reach.link.unitId);
    if (!(role === "manager" || actor.isSystemAdmin)) {
      return c.json({ error: "forbidden" }, 403);
    }
    // The Link Code typed back, as the confirmation asks: a slip of the mouse deletes nothing.
    if (normalizeCode(text((await readJson(c))?.confirmCode)) !== reach.link.code) {
      return c.json({ error: "confirm-code" }, 422);
    }
    await store.deleteLink({ at: now(), byAccountId: actor.accountId, linkId: reach.link.id });
    return c.body(null, 204);
  });

  /** Every change of Target and every switch-off and -on, for the Member of the owning Unit. */
  app.get("/api/links/:code/history", async (c) => {
    const reach = await reachLink(c, store, { peopleOnly: true });
    if (reach instanceof Response) {
      return reach;
    }
    return c.json({ history: (await store.listHistory(reach.link.id)).map(presentEntry) });
  });

  /** Visits per day of the Organization, oldest first. Days nobody opened the Link are left out. */
  app.get("/api/links/:code/visits", async (c) => {
    const reach = await reachLink(c, store);
    if (reach instanceof Response) {
      return reach;
    }
    return c.json(
      await linkVisitsOutcome({ now, store }, reach.link.id, { by: c.req.query("by"), days: c.req.query("days") })
    );
  });
};

export {
  changeTargetOutcome,
  createLink,
  createLinkOutcome,
  disableLinkOutcome,
  enableLinkOutcome,
  type LinkView,
  linkView,
  linkVisitsOutcome,
  type OpFailure,
  type OpResult,
  present,
  presentEntry,
  type Reach,
  reachLink,
  registerLinkRoutes,
  sourcesOf
};
