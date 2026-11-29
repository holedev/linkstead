import type { Hono } from "hono";
import { isAllowedEmail, normalizeEmail } from "../../domain/email";
import type { JobRun, Probe } from "../../domain/integration";
import { checkChosenCode, isWellFormedCode, normalizeCode } from "../../domain/link-code";
import { isExempt } from "../../domain/safety";
import type { AppContext, AppDeps, AppEnv, IntegrationSetup } from "../context";
import { positiveInt, readJson, text } from "../http";
import type { LinkRecord, Store } from "../store";
import { issueSetupLink } from "./auth";
import { createLink, linkView, present, presentEntry } from "./links";

const MAX_NAME = 100;
const MAX_NOTE = 200;

/**
 * What only a System Administrator does: Unit, Reserved Code, and reaching a Link of any Unit.
 * Always a signed-in person - none of this is in the API an API Key speaks (AGENTS.md).
 */
const systemAdmin = (c: AppContext): { accountId: number } | Response => {
  const actor = c.get("actor");
  if (actor?.kind !== "account") {
    return c.json({ error: "not-signed-in" }, 401);
  }
  return actor.isSystemAdmin ? { accountId: actor.accountId } : c.json({ error: "forbidden" }, 403);
};

const linkInPath = async (c: AppContext, store: Store): Promise<LinkRecord | null> => {
  const code = normalizeCode(c.req.param("code") ?? "");
  return isWellFormedCode(code) ? await store.findLink(code) : null;
};

/** What Analytics Engine needs, by the names the platform's settings give them. */
const ANALYTICS_ENGINE_PARTS = ["VISIT_EVENTS", "CF_ACCOUNT_ID", "CF_API_TOKEN"];

/** How an Integration stands: answering, set up but failing (and why), or not set up at all. */
const standing = async (configured: boolean, probe: (() => Promise<Probe>) | undefined) => {
  if (!configured) {
    return { problem: null, status: "absent" as const };
  }
  const tried = probe ? await probe() : ({ ok: true } as const);
  return tried.ok
    ? { problem: null, status: "working" as const }
    : { problem: tried.problem, status: "failing" as const };
};

const presentRun = (run: JobRun) => run && { ...run, ranAt: run.ranAt.toISOString() };

const registerAdminRoutes = (app: Hono<AppEnv>, deps: AppDeps) => {
  const { store, now = () => new Date(), checkSafety, logos: logoFiles } = deps;
  /** What the installation is set up with: as the platform said, or as far as the app can tell. */
  const integrations: IntegrationSetup = deps.integrations ?? {
    analyticsEngine: { missing: deps.visitEvents ? [] : ANALYTICS_ENGINE_PARTS },
    logos: { configured: Boolean(deps.logos) },
    safeBrowsing: { configured: Boolean(checkSafety) }
  };

  // ── Integration ───────────────────────────────────────────────────────────
  /**
   * Every Integration, whether it is set up and answers - each is tried now - and how its
   * scheduled job last ran; with the Links the Safety Check marked or a System Administrator
   * exempted. Never a secret's value.
   */
  app.get("/api/admin/integrations", async (c) => {
    const admin = systemAdmin(c);
    if (admin instanceof Response) {
      return admin;
    }
    const { safeBrowsing, analyticsEngine, logos } = integrations;
    const [organization, runs, links, safety, events] = await Promise.all([
      store.getOrganization(),
      store.listJobRuns(),
      store.listSafetyLinks(),
      standing(safeBrowsing.configured, safeBrowsing.probe),
      standing(analyticsEngine.missing.length === 0, analyticsEngine.probe)
    ]);
    return c.json({
      analyticsEngine: {
        ...events,
        lastRun: presentRun(runs["visit-rollup"]),
        // Some parts set and not all: Visits silently go to D1, which is worth saying.
        missing: analyticsEngine.missing.length < ANALYTICS_ENGINE_PARTS.length ? analyticsEngine.missing : []
      },
      logos: { problem: null, status: logos.configured ? "working" : "absent" },
      safeBrowsing: { ...safety, enabled: organization.safetyCheckEnabled, lastRun: presentRun(runs["safety-check"]) },
      safetyLinks: links.map((link) => ({
        code: link.code,
        exempt: isExempt(link),
        name: link.name,
        target: link.target,
        unitName: link.unitName,
        unsafeSince: link.unsafeSince?.toISOString() ?? null
      }))
    });
  });

  /**
   * Switches the Safety Check off or on for the whole Organization, for an administrator who cannot
   * reach the platform's settings. Off, it is as if no key were set: nothing is looked up, and
   * marks are kept but warn nobody until it is on again.
   */
  app.put("/api/admin/safety-check", async (c) => {
    const admin = systemAdmin(c);
    if (admin instanceof Response) {
      return admin;
    }
    const enabled = (await readJson(c))?.enabled;
    if (typeof enabled !== "boolean") {
      return c.json({ error: "bad-settings" }, 422);
    }
    const current = await store.getOrganization();
    await store.saveOrganization({ ...current, safetyCheckEnabled: enabled }, now());
    return c.json({ enabled });
  });

  // ── System Administrator ─────────────────────────────────────────────────────
  app.get("/api/admin/admins", async (c) => {
    const admin = systemAdmin(c);
    if (admin instanceof Response) {
      return admin;
    }
    return c.json({ admins: await store.listSystemAdmins() });
  });

  /**
   * Makes someone a System Administrator, by email. A person the system has not met gets a Account
   * and a one-time link to set a password. The role is not membership: it puts them in no Unit.
   */
  app.post("/api/admin/admins", async (c) => {
    const admin = systemAdmin(c);
    if (admin instanceof Response) {
      return admin;
    }
    const email = normalizeEmail(text((await readJson(c))?.email));
    if (!isAllowedEmail(email, (await store.getOrganization()).emailDomains)) {
      return c.json({ error: "email-not-allowed" }, 422);
    }
    const account = (await store.findAccountByEmail(email)) ?? (await store.createAccount(email, false));
    if (!(await store.grantSystemAdmin(account.id))) {
      return c.json({ error: "already-admin" }, 409);
    }
    const setupUrl = account.passwordHash
      ? null
      : await issueSetupLink(store, account.id, new URL(c.req.url).origin, now());
    return c.json({ email, setupUrl }, 201);
  });

  /**
   * Takes the role away - from anyone, oneself included, but never from the last one. The Account
   * and its memberships stay. It takes effect on that person's very next request.
   */
  app.delete("/api/admin/admins/:email", async (c) => {
    const admin = systemAdmin(c);
    if (admin instanceof Response) {
      return admin;
    }
    const account = await store.findAccountByEmail(normalizeEmail(c.req.param("email")));
    const outcome = account ? await store.revokeSystemAdmin(account.id) : "not-an-admin";
    if (outcome === "not-an-admin") {
      return c.json({ error: "not-an-admin" }, 404);
    }
    return outcome === "done" ? c.body(null, 204) : c.json({ error: "last-admin" }, 409);
  });

  // ── Unit ────────────────────────────────────────────────────────────────
  app.get("/api/admin/units", async (c) => {
    const admin = systemAdmin(c);
    if (admin instanceof Response) {
      return admin;
    }
    return c.json({ units: await store.listUnitOverviews() });
  });

  /** Creates a Unit together with its first Unit Manager - it is never without one. */
  app.post("/api/admin/units", async (c) => {
    const admin = systemAdmin(c);
    if (admin instanceof Response) {
      return admin;
    }
    const body = await readJson(c);
    const name = text(body?.name);
    const managerEmail = normalizeEmail(text(body?.managerEmail));
    if (!name || name.length > MAX_NAME) {
      return c.json({ error: "bad-name" }, 422);
    }
    if (!isAllowedEmail(managerEmail, (await store.getOrganization()).emailDomains)) {
      return c.json({ error: "email-not-allowed" }, 422);
    }
    const unit = await store.createUnit(name);
    if (!unit) {
      return c.json({ error: "unit-name-taken" }, 409);
    }
    const account = (await store.findAccountByEmail(managerEmail)) ?? (await store.createAccount(managerEmail, false));
    await store.addMembership(account.id, unit.id, "manager");
    const setupUrl = account.passwordHash
      ? null
      : await issueSetupLink(store, account.id, new URL(c.req.url).origin, now());
    return c.json({ id: unit.id, managerEmail, name: unit.name, setupUrl }, 201);
  });

  /**
   * Folds a Unit into another - for offices that merge. Its Links keep their addresses, so
   * nothing printed changes; the other Unit takes them, its members and its API Key, and this
   * one is dissolved. Cannot be undone, which is why the UI asks first.
   */
  app.post("/api/admin/units/:unitId/merge", async (c) => {
    const admin = systemAdmin(c);
    if (admin instanceof Response) {
      return admin;
    }
    const fromId = positiveInt(c.req.param("unitId"));
    const intoId = positiveInt(String((await readJson(c))?.intoUnitId ?? ""));
    const from = fromId ? await store.findUnit(fromId) : null;
    const into = intoId ? await store.findUnit(intoId) : null;
    if (!(from && into)) {
      return c.json({ error: "unknown-unit" }, 404);
    }
    if (from.id === into.id) {
      return c.json({ error: "same-unit" }, 422);
    }
    const moved = await store.mergeUnit({
      at: now(),
      byAccountId: admin.accountId,
      fromUnitId: from.id,
      intoUnitId: into.id
    });
    return c.json({ from: from.name, into: { id: into.id, name: into.name }, moved });
  });

  /**
   * Renames a Unit. Nothing printed carries its name, so nothing outside changes; a name another
   * Unit has, or had before it was dissolved, is refused.
   */
  app.put("/api/admin/units/:unitId", async (c) => {
    const admin = systemAdmin(c);
    if (admin instanceof Response) {
      return admin;
    }
    const unitId = positiveInt(c.req.param("unitId"));
    const name = text((await readJson(c))?.name);
    if (!name || name.length > MAX_NAME) {
      return c.json({ error: "bad-name" }, 422);
    }
    const outcome = unitId ? await store.renameUnit(unitId, name) : "unknown";
    if (outcome === "unknown") {
      return c.json({ error: "unknown-unit" }, 404);
    }
    return outcome === "done" ? c.json({ id: unitId, name }) : c.json({ error: "unit-name-taken" }, 409);
  });

  /** Dissolves a Unit that owns no Link. One that still does must give its Links away first. */
  app.delete("/api/admin/units/:unitId", async (c) => {
    const admin = systemAdmin(c);
    if (admin instanceof Response) {
      return admin;
    }
    const unitId = positiveInt(c.req.param("unitId"));
    if (!(unitId && (await store.unitExists(unitId)))) {
      return c.json({ error: "unknown-unit" }, 404);
    }
    if (!(await store.dissolveUnit(unitId, now()))) {
      return c.json({ error: "unit-owns-links" }, 409);
    }
    return c.body(null, 204);
  });

  // ── Reserved Code ─────────────────────────────────────────────────────────
  app.get("/api/admin/reserved-codes", async (c) => {
    const admin = systemAdmin(c);
    if (admin instanceof Response) {
      return admin;
    }
    const codes = await store.listReservedCodes();
    return c.json({ codes: codes.map((code) => ({ ...code, createdAt: code.createdAt.toISOString() })) });
  });

  app.post("/api/admin/reserved-codes", async (c) => {
    const admin = systemAdmin(c);
    if (admin instanceof Response) {
      return admin;
    }
    const body = await readJson(c);
    const code = normalizeCode(text(body?.code));
    const note = text(body?.note);
    // The system's own paths answer `reserved` here too: they are held back already, for good. A
    // code shorter than 3 may be reserved, as only a System Administrator hands those out anyway.
    const problem = checkChosenCode(code, undefined, true);
    if (problem) {
      return c.json({ error: "bad-code", problem }, 422);
    }
    if (note.length > MAX_NOTE) {
      return c.json({ error: "bad-note" }, 422);
    }
    if (await store.findLink(code)) {
      return c.json({ error: "code-taken" }, 409);
    }
    if (!(await store.addReservedCode(code, note))) {
      return c.json({ error: "already-reserved" }, 409);
    }
    return c.json({ code, note }, 201);
  });

  /** Frees a reserved code for whoever asks first. It is not a Link; nothing printed depends on it. */
  app.delete("/api/admin/reserved-codes/:code", async (c) => {
    const admin = systemAdmin(c);
    if (admin instanceof Response) {
      return admin;
    }
    if (!(await store.removeReservedCode(normalizeCode(c.req.param("code"))))) {
      return c.json({ error: "unknown-code" }, 404);
    }
    return c.body(null, 204);
  });

  // ── Links of any Unit ───────────────────────────────────────────────────
  /**
   * Creates a Link for a Unit the administrator need not belong to, and may give it a Reserved
   * Code - the one way such a code is handed out.
   */
  app.post("/api/admin/links", async (c) => {
    const admin = systemAdmin(c);
    if (admin instanceof Response) {
      return admin;
    }
    const body = await readJson(c);
    const unitId = positiveInt(String(body?.unitId ?? ""));
    if (!(unitId && (await store.unitExists(unitId)))) {
      return c.json({ error: "unknown-unit" }, 404);
    }
    const creator = { accountId: admin.accountId, apiKeyId: null, unitId };
    return createLink(c, { checkSafety, now, store }, creator, body, true);
  });

  /** Looks a Link up by its Link Code, whichever Unit owns it, with its history. */
  app.get("/api/admin/links/:code", async (c) => {
    const admin = systemAdmin(c);
    if (admin instanceof Response) {
      return admin;
    }
    const link = await linkInPath(c, store);
    if (!link) {
      return c.json({ error: "unknown-link" }, 404);
    }
    const unit = await store.findUnit(link.unitId);
    return c.json({
      ...present(link, await linkView(c, store, checkSafety)),
      deletedAt: link.deletedAt?.toISOString() ?? null,
      history: (await store.listHistory(link.id)).map(presentEntry),
      unitName: unit?.name ?? ""
    });
  });

  /** Gives a Link to another Unit. Its Link Code, its Target and its Visits go with it unchanged. */
  app.post("/api/admin/links/:code/move", async (c) => {
    const admin = systemAdmin(c);
    if (admin instanceof Response) {
      return admin;
    }
    const link = await linkInPath(c, store);
    if (!link) {
      return c.json({ error: "unknown-link" }, 404);
    }
    if (link.deletedAt) {
      return c.json({ error: "unknown-link" }, 404);
    }
    const unitId = positiveInt(String((await readJson(c))?.unitId ?? ""));
    const unit = unitId ? await store.findUnit(unitId) : null;
    if (!unit) {
      return c.json({ error: "unknown-unit" }, 404);
    }
    if (unit.id === link.unitId) {
      return c.json({ error: "same-unit" }, 422);
    }
    const moved = await store.moveLink({
      at: now(),
      byAccountId: admin.accountId,
      fromUnitId: link.unitId,
      linkId: link.id,
      toUnitId: unit.id
    });
    if (!moved) {
      return c.json({ error: "link-moved" }, 409);
    }
    const shown = await linkView(c, store, checkSafety);
    return c.json({ ...present({ ...link, unitId: unit.id }, shown), unitName: unit.name });
  });

  // ── Deleted Links (ADR-0011) ──────────────────────────────────────────────
  /** Every Deleted Link, most recently deleted first, with who deleted it and its Unit. */
  app.get("/api/admin/deleted-links", async (c) => {
    const admin = systemAdmin(c);
    if (admin instanceof Response) {
      return admin;
    }
    const deleted = await store.listDeletedLinks();
    return c.json({ links: deleted.map((link) => ({ ...link, deletedAt: link.deletedAt.toISOString() })) });
  });

  /**
   * Brings a Deleted Link back, `{"unitId"}`: into that live Unit - its own, or another - switched
   * off, so the Unit gives it a new Target before visitors are sent anywhere. Its Link Code, Visits
   * and history are as they were; the deletion and the restoration stay in the history.
   */
  app.post("/api/admin/links/:code/restore", async (c) => {
    const admin = systemAdmin(c);
    if (admin instanceof Response) {
      return admin;
    }
    const link = await linkInPath(c, store);
    if (!link) {
      return c.json({ error: "unknown-link" }, 404);
    }
    if (!link.deletedAt) {
      return c.json({ error: "not-deleted" }, 409);
    }
    const unitId = positiveInt(String((await readJson(c))?.unitId ?? ""));
    const unit = unitId ? await store.findUnit(unitId) : null;
    if (!unit) {
      return c.json({ error: "unknown-unit" }, 404);
    }
    if (!(await store.restoreLink({ at: now(), byAccountId: admin.accountId, linkId: link.id, toUnitId: unit.id }))) {
      return c.json({ error: "not-deleted" }, 409);
    }
    const restored = await store.findLink(link.code);
    if (!restored) {
      return c.json({ error: "unknown-link" }, 404);
    }
    return c.json({ ...present(restored, await linkView(c, store, checkSafety)), unitName: unit.name });
  });

  /**
   * Purges a Deleted Link, `{"confirmCode"}` - its Link Code typed back: the row, its history, its
   * Visits and its own logo go, and the code is free for the next Link to take. Cannot be undone.
   */
  app.delete("/api/admin/links/:code/purge", async (c) => {
    const admin = systemAdmin(c);
    if (admin instanceof Response) {
      return admin;
    }
    const link = await linkInPath(c, store);
    if (!link) {
      return c.json({ error: "unknown-link" }, 404);
    }
    if (!link.deletedAt) {
      return c.json({ error: "not-deleted" }, 409);
    }
    if (normalizeCode(text((await readJson(c))?.confirmCode)) !== link.code) {
      return c.json({ error: "confirm-code" }, 422);
    }
    if (!(await store.purgeLink(link.id))) {
      return c.json({ error: "not-deleted" }, 409);
    }
    if (link.logoKey) {
      await logoFiles?.delete(link.logoKey);
    }
    return c.body(null, 204);
  });

  /**
   * Gives a Safety Exemption, `{"exempt": true, "expectedTarget"}`, or withdraws it (ADR-0010). Only
   * for the Target the administrator was shown, and only one the Safety Check has marked: it is
   * the answer to a listing known to be wrong, not a licence given in advance. Recorded with who.
   */
  app.put("/api/admin/links/:code/safety-exemption", async (c) => {
    const admin = systemAdmin(c);
    if (admin instanceof Response) {
      return admin;
    }
    const link = await linkInPath(c, store);
    if (!link || link.deletedAt) {
      return c.json({ error: "unknown-link" }, 404);
    }
    const body = await readJson(c);
    const exempt = body?.exempt;
    if (typeof exempt !== "boolean") {
      return c.json({ error: "bad-exemption" }, 422);
    }
    const expected = typeof body?.expectedTarget === "string" ? body.expectedTarget.trim() : null;
    if (exempt && expected !== link.target) {
      return c.json({ error: "target-changed", target: link.target }, 409);
    }
    if (exempt && !link.unsafeSince) {
      return c.json({ error: "not-unsafe" }, 422);
    }
    const at = now();
    await store.setSafetyExemption({ at, byAccountId: admin.accountId, exempt, linkId: link.id, target: link.target });
    const shown = await linkView(c, store, checkSafety);
    return c.json(present({ ...link, safetyExemptTarget: exempt ? link.target : null }, shown));
  });
};

export { registerAdminRoutes, systemAdmin };
