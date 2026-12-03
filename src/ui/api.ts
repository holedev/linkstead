import type { Language } from "../domain/organization";
import { stretchPassword } from "../domain/password";
import { DEFAULT_QR_STYLE, type QrShape, type QrStyle } from "../domain/qr-style";
import type { RedirectType } from "../domain/redirect";
import type { SafetyChange } from "../domain/safety";

/** The one place the UI talks to the server. Every screen goes through `api`. */

type Role = "manager" | "member";
type UnitMembership = { unitId: number; unitName: string; role: Role };
type Me = { email: string; isSystemAdmin: boolean; units: UnitMembership[] };
type Link = {
  code: string;
  url: string;
  name: string;
  note: string;
  target: string;
  unitId: number;
  enabled: boolean;
  disabledBySystem: boolean;
  /** The Group it is sorted into, if any. */
  groupId: number | null;
  logoChoice: LogoChoice;
  /** How much of the QR's logo box the logo fills, in percent: 40 to 100. */
  logoScale: number;
  /** How it looks when pasted somewhere, as its Unit set it. Empty parts take the Target's. */
  preview: Preview;
  visits: number;
  createdAt: string;
  /** Put away from the list. It still opens. */
  archived: boolean;
  /** Since when the Safety Check has found the Target listed as unsafe, or null - also while it is off. */
  unsafeSince: string | null;
  /** A System Administrator vouched for this very Target (ADR-0010). */
  safetyExempt: boolean;
  /** Whether visitors meet the warning instead of the Target now. */
  warnsVisitors: boolean;
  /** When it stops opening, or null for never. */
  expiresAt: string | null;
  /** Whether visitors must give a password first. */
  hasPassword: boolean;
  qrShape: QrShape;
  /** What it answers with when it sends visitors on (ADR-0009). */
  redirectType: RedirectType;
  /** Whether a Trailing Path is carried on to the Target (ADR-0013). */
  pathForwarding: boolean;
};
type Author = { kind: "account"; email: string } | { kind: "key"; name: string } | null;
type HistoryEntry = { at: string; by: Author } & (
  | { kind: "target"; oldTarget: string; newTarget: string }
  | { kind: "redirect"; oldType: RedirectType; newType: RedirectType }
  | { kind: "forwarding"; enabled: boolean }
  | { kind: "unit"; oldUnitName: string; newUnitName: string }
  | { kind: "status"; enabled: boolean; bySystem: boolean }
  | { kind: "safety"; change: SafetyChange; target: string }
  | { kind: "restored"; unitName: string }
  | { kind: "deleted" }
);
/** A Deleted Link, as the System Administrator's list shows it (ADR-0011). */
type DeletedLink = {
  code: string;
  name: string;
  target: string;
  unitId: number;
  unitName: string;
  /** Its Unit was dissolved since: it can only go back to another. */
  unitDissolved: boolean;
  deletedAt: string;
  deletedBy: string | null;
  visits: number;
};
/** How an Integration stands: answering, set up but failing (and why), or not set up. */
type IntegrationStatus = { status: "working" | "failing" | "absent"; problem: string | null };
type JobRun = { ranAt: string; ok: boolean; detail: string } | null;
/** A Link the Safety Check marked, or a System Administrator exempted. */
type SafetyLink = {
  code: string;
  name: string;
  unitName: string;
  target: string;
  unsafeSince: string | null;
  exempt: boolean;
};
type Integrations = {
  safeBrowsing: IntegrationStatus & { enabled: boolean; lastRun: JobRun };
  analyticsEngine: IntegrationStatus & { missing: string[]; lastRun: JobRun };
  logos: IntegrationStatus;
  safetyLinks: SafetyLink[];
};
type UnitOverview = { id: number; name: string; linkCount: number; managers: string[] };
type ReservedCode = { code: string; note: string; createdAt: string };
/** A Link as a System Administrator finds it: with the Unit that owns it and its history. */
type FoundLink = Link & { unitName: string; history: HistoryEntry[]; deletedAt: string | null };
type NewLinkInput = {
  unitId: number;
  name: string;
  target: string;
  code: string;
  note: string;
  groupId?: number | null;
  /** 302 when left out. */
  redirectType?: RedirectType;
  /** Off when left out (ADR-0013). */
  pathForwarding?: boolean;
  /** Keeps a Target the Safety Check lists: the Link warns its visitors until it is exempted. */
  saveUnsafe?: boolean;
};
/** A Group: a Unit's own way of sorting its Links. */
type LinkGroup = { id: number; name: string; linkCount: number };
type Preview = { title: string; description: string; image: string };
/** A country (two letters) or a referring site, and its Visits. "" is "not known". */
type VisitSource = { value: string; count: number };
type Visits = {
  total: number;
  days: { day: string; count: number }[];
  countries: VisitSource[];
  referrers: VisitSource[];
  devices: VisitSource[];
  browsers: VisitSource[];
};
/** Visits by hour of the day, 0 to 23, over the last `days` - where Analytics Engine keeps them. */
type HourlyVisits = { days: number; hours: number[] };
/** What Visits per day may be split by, to compare. A Link's own view offers the sources only. */
type VisitSplit = "link" | "group" | "country" | "referrer" | "device" | "browser";
type DayCount = { day: string; count: number };
/**
 * One line of a split: a Link Code and its name, a Group's id and name ("" for the Links in none),
 * or a source's value twice; `other` for every value past the five with the most Visits.
 */
type VisitSeries = { key: string; label: string; other: boolean; days: DayCount[] };
/** Visits over a stretch of days, or since the start when `since` is null; with the stretch before. */
type ComparedVisits = Visits & {
  since: string | null;
  today: string;
  /** The stretch of as many days just before, or null for "since the start". */
  previous: { since: string; until: string; total: number; days: DayCount[] } | null;
  by: VisitSplit | null;
  series: VisitSeries[];
};
/** A Unit's Visits over a stretch of days, or since the start when `since` is null. */
type UnitVisits = ComparedVisits & {
  topLinks: { code: string; name: string; count: number }[];
};
type LogoChoice = "inherit" | "none" | "custom";
type Member = { email: string; role: Role; hasPassword: boolean };
type ApiKey = { id: number; name: string; createdAt: string; revokedAt: string | null };
/** The Organization the installation serves (ADR-0007), as anyone may read it. */
type Organization = {
  name: string;
  emailDomains: string[];
  language: Language;
  timeZone: string;
  brandColor: string;
  /** Where the UI's logo is served, or null when none was uploaded. */
  uiLogo: string | null;
  /** Whether Visits go through Analytics Engine, so they can be read by hour (ADR-0008). */
  hourlyVisits: boolean;
};
type OrganizationSettings = Partial<
  Pick<Organization, "name" | "emailDomains" | "language" | "timeZone" | "brandColor">
>;

/** A refusal from the server: its machine-readable reason, never prose. `messages.ts` words it. */
class ApiFailure extends Error {
  readonly status: number;
  readonly code: string;
  readonly problem: string | undefined;

  constructor(status: number, code: string, problem?: string) {
    super(code);
    this.status = status;
    this.code = code;
    this.problem = problem;
  }
}

const call = async <T>(method: string, path: string, body?: unknown): Promise<T> => {
  // A request that never got an answer is its own reason, told apart from any the server gives.
  const response = await fetch(path, {
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: "same-origin",
    headers: body === undefined ? undefined : { "content-type": "application/json" },
    method
  }).catch(() => null);
  if (!response) {
    throw new ApiFailure(0, "network");
  }
  if (response.status === 204) {
    return undefined as T;
  }
  const data = (await response.json().catch(() => null)) as { error?: string; problem?: string } | null;
  if (!response.ok) {
    throw new ApiFailure(response.status, data?.error ?? "unknown", data?.problem);
  }
  return data as T;
};

const failureOf = async (response: Response): Promise<ApiFailure> => {
  const data = (await response.json().catch(() => null)) as { error?: string; problem?: string } | null;
  return new ApiFailure(response.status, data?.error ?? "unknown", data?.problem);
};

/** A QR as the server drew it. The API returns SVG only; PNG is made from it in the browser. */
const svg = async (path: string): Promise<string> => {
  const response = await fetch(path, { credentials: "same-origin" }).catch(() => null);
  if (!response) {
    throw new ApiFailure(0, "network");
  }
  if (!response.ok) {
    throw await failureOf(response);
  }
  return response.text();
};

/** Sends a logo file as the request body. The server decides what it is from its bytes. */
const upload = async (path: string, file: File): Promise<void> => {
  const response = await fetch(path, {
    body: file,
    credentials: "same-origin",
    headers: { "content-type": "application/octet-stream" },
    method: "PUT"
  }).catch(() => null);
  if (!response) {
    throw new ApiFailure(0, "network");
  }
  if (!response.ok) {
    throw await failureOf(response);
  }
};

/** `?days=` and `?by=` as asked; neither for every day so far, all together. */
const visitQuery = (days: number | null, by: VisitSplit | null): string => {
  const params = new URLSearchParams();
  if (days) {
    params.set("days", String(days));
  }
  if (by) {
    params.set("by", by);
  }
  const query = params.toString();
  return query ? `?${query}` : "";
};

const api = {
  addMember: (unitId: number, email: string, role: Role) =>
    call<{ email: string; role: Role; setupUrl: string | null }>("POST", `/api/units/${unitId}/members`, {
      email,
      role
    }),
  adminAdmins: () => call<{ admins: { email: string; hasPassword: boolean }[] }>("GET", "/api/admin/admins"),
  adminCreateLink: (input: NewLinkInput) => call<Link>("POST", "/api/admin/links", input),
  adminCreateUnit: (name: string, managerEmail: string) =>
    call<{ id: number; name: string; managerEmail: string; setupUrl: string | null }>("POST", "/api/admin/units", {
      managerEmail,
      name
    }),
  adminDeletedLinks: () => call<{ links: DeletedLink[] }>("GET", "/api/admin/deleted-links"),
  adminDissolveUnit: (unitId: number) => call<void>("DELETE", `/api/admin/units/${unitId}`),
  adminFindLink: (code: string) => call<FoundLink>("GET", `/api/admin/links/${encodeURIComponent(code)}`),
  adminGrant: (email: string) =>
    call<{ email: string; setupUrl: string | null }>("POST", "/api/admin/admins", { email }),
  adminIntegrations: () => call<Integrations>("GET", "/api/admin/integrations"),
  adminLogo: () => call<{ set: boolean }>("GET", "/api/admin/qr-logo"),
  adminLogoPreview: () => svg("/api/admin/qr-preview"),
  adminMergeUnit: (unitId: number, intoUnitId: number) =>
    call<{
      from: string;
      into: { id: number; name: string };
      moved: { links: number; members: number; keys: number };
    }>("POST", `/api/admin/units/${unitId}/merge`, { intoUnitId }),
  adminMoveLink: (code: string, unitId: number) =>
    call<Link & { unitName: string }>("POST", `/api/admin/links/${code}/move`, { unitId }),
  /** Removes a Deleted Link for good, freeing its code (ADR-0011). */
  adminPurgeLink: (code: string, confirmCode: string) =>
    call<void>("DELETE", `/api/admin/links/${code}/purge`, { confirmCode }),
  adminRemoveLogo: () => call<void>("DELETE", "/api/admin/qr-logo"),
  adminRemoveUiLogo: () => call<Organization>("DELETE", "/api/admin/ui-logo"),
  adminRenameUnit: (unitId: number, name: string) =>
    call<{ id: number; name: string }>("PUT", `/api/admin/units/${unitId}`, { name }),
  adminReserve: (code: string, note: string) =>
    call<{ code: string; note: string }>("POST", "/api/admin/reserved-codes", { code, note }),
  adminReservedCodes: () => call<{ codes: ReservedCode[] }>("GET", "/api/admin/reserved-codes"),
  /** Brings a Deleted Link back into a Unit, switched off (ADR-0011). */
  adminRestoreLink: (code: string, unitId: number) =>
    call<Link & { unitName: string }>("POST", `/api/admin/links/${code}/restore`, { unitId }),
  adminRevoke: (email: string) => call<void>("DELETE", `/api/admin/admins/${encodeURIComponent(email)}`),
  adminSaveSettings: (settings: Partial<OrganizationSettings>) =>
    call<Organization>("PUT", "/api/admin/settings", settings),
  /** Gives a Safety Exemption for the Target shown, or withdraws it (ADR-0010). */
  adminSetExemption: (code: string, exempt: boolean, expectedTarget: string) =>
    call<Link>("PUT", `/api/admin/links/${code}/safety-exemption`, { exempt, expectedTarget }),
  adminSetSafetyCheck: (enabled: boolean) => call<{ enabled: boolean }>("PUT", "/api/admin/safety-check", { enabled }),
  adminUnits: () => call<{ units: UnitOverview[] }>("GET", "/api/admin/units"),
  adminUnreserve: (code: string) => call<void>("DELETE", `/api/admin/reserved-codes/${code}`),
  adminUploadLogo: (file: File) => upload("/api/admin/qr-logo", file),
  adminUploadUiLogo: (file: File) => upload("/api/admin/ui-logo", file),
  archiveLink: (code: string) => call<Link>("POST", `/api/links/${code}/archive`),
  /**
   * Creates the first System Administrator with the Organization's settings, from the first-run
   * screen. `secret` is the deploy's `BOOTSTRAP_TOKEN`; the password is stretched here, and the
   * answer starts the session.
   */
  bootstrap: async (
    secret: string,
    input: OrganizationSettings & { email: string; password: string; unitName?: string }
  ): Promise<Me> => {
    const { password, ...rest } = input;
    const response = await fetch("/api/bootstrap", {
      body: JSON.stringify({ ...rest, passwordKey: await stretchPassword(password, input.email) }),
      credentials: "same-origin",
      headers: { authorization: `Bearer ${secret}`, "content-type": "application/json" },
      method: "POST"
    }).catch(() => null);
    if (!response) {
      throw new ApiFailure(0, "network");
    }
    if (!response.ok) {
      throw await failureOf(response);
    }
    return (await response.json()) as Me;
  },
  /** Whether the installation still waits for its first System Administrator. */
  bootstrapState: () => call<{ hasUnits: boolean; needed: boolean; secretSet: boolean }>("GET", "/api/bootstrap"),
  changeTarget: (code: string, target: string, expectedTarget: string, resetPreview = false, saveUnsafe = false) =>
    call<Link>("PUT", `/api/links/${code}/target`, { expectedTarget, resetPreview, saveUnsafe, target }),
  createGroup: (unitId: number, name: string) => call<LinkGroup>("POST", `/api/units/${unitId}/groups`, { name }),
  createKey: (unitId: number, name: string) =>
    call<{ id: number; key: string; name: string }>("POST", `/api/units/${unitId}/keys`, { name }),
  createLink: (input: NewLinkInput) => call<Link>("POST", "/api/links", input),
  deleteGroup: (unitId: number, groupId: number) => call<void>("DELETE", `/api/units/${unitId}/groups/${groupId}`),
  /** Deletes a Link for good. `confirmCode` is its Link Code typed back by whoever confirmed. */
  deleteLink: (code: string, confirmCode: string) => call<void>("DELETE", `/api/links/${code}`, { confirmCode }),
  disableLink: (code: string) => call<Link>("POST", `/api/links/${code}/disable`),
  enableLink: (code: string) => call<Link>("POST", `/api/links/${code}/enable`),
  groups: (unitId: number) => call<{ groups: LinkGroup[] }>("GET", `/api/units/${unitId}/groups`),
  history: (code: string) => call<{ history: HistoryEntry[] }>("GET", `/api/links/${code}/history`),
  keys: (unitId: number) => call<{ keys: ApiKey[] }>("GET", `/api/units/${unitId}/keys`),
  link: (code: string) => call<Link>("GET", `/api/links/${encodeURIComponent(code)}`),
  linkPreview: (code: string) =>
    call<{ own: Preview; fromTarget: Preview | null }>("GET", `/api/links/${code}/preview`),
  linkQr: (code: string, style: QrStyle = DEFAULT_QR_STYLE) =>
    svg(`/api/links/${code}/qr${style === DEFAULT_QR_STYLE ? "" : `?style=${style}`}`),
  links: (unitId: number) => call<{ links: Link[] }>("GET", `/api/links?unitId=${unitId}`),
  linkVisitHours: (code: string, days: number) =>
    call<HourlyVisits>("GET", `/api/links/${code}/visits/hours?days=${days}`),
  /** The password is stretched here, in the browser; the server is sent the result and never the password. */
  login: async (email: string, password: string) =>
    call<Me>("POST", "/api/auth/login", { email, passwordKey: await stretchPassword(password, email) }),
  logout: () => call<void>("POST", "/api/auth/logout"),
  me: () => call<Me>("GET", "/api/auth/me"),
  members: (unitId: number) => call<{ members: Member[] }>("GET", `/api/units/${unitId}/members`),
  organization: () => call<Organization>("GET", "/api/organization"),
  reissueSetup: (unitId: number, email: string) =>
    call<{ email: string; setupUrl: string }>("POST", `/api/units/${unitId}/members/password-setup`, { email }),
  removeMember: (unitId: number, email: string) =>
    call<void>("DELETE", `/api/units/${unitId}/members/${encodeURIComponent(email)}`),
  removeUnitLogo: (unitId: number) => call<void>("DELETE", `/api/units/${unitId}/qr-logo`),
  renameGroup: (unitId: number, groupId: number, name: string) =>
    call<{ id: number; name: string }>("PUT", `/api/units/${unitId}/groups/${groupId}`, { name }),
  revokeKey: (unitId: number, keyId: number) => call<void>("DELETE", `/api/units/${unitId}/keys/${keyId}`),
  /**
   * Who may open the Link: `password` sets one (null removes it), `expiresAt` an ISO moment (null
   * for never). A part left out stays as it is.
   */
  setLinkAccess: (code: string, access: { password?: string | null; expiresAt?: string | null }) =>
    call<Link>("PUT", `/api/links/${code}/access`, access),
  setLinkForwarding: (code: string, enabled: boolean) =>
    call<Link>("PUT", `/api/links/${code}/forwarding`, { enabled }),
  setLinkGroup: (code: string, groupId: number | null) => call<Link>("PUT", `/api/links/${code}/group`, { groupId }),
  setLinkLogoChoice: (code: string, choice: "inherit" | "none") =>
    call<{ logoChoice: LogoChoice; logoScale: number }>("PUT", `/api/links/${code}/qr-logo`, { choice }),
  setLinkLogoScale: (code: string, scale: number) =>
    call<{ logoChoice: LogoChoice; logoScale: number }>("PUT", `/api/links/${code}/qr-logo`, { scale }),
  setLinkPreview: (code: string, preview: Preview) => call<Link>("PUT", `/api/links/${code}/preview`, preview),
  setLinkQrShape: (code: string, shape: QrShape) =>
    call<{ qrShape: QrShape }>("PUT", `/api/links/${code}/qr-shape`, { shape }),
  setLinkRedirect: (code: string, redirectType: RedirectType) =>
    call<Link>("PUT", `/api/links/${code}/redirect`, { redirectType }),
  setMemberRole: (unitId: number, email: string, role: Role) =>
    call<void>("PUT", `/api/units/${unitId}/members/${encodeURIComponent(email)}`, { role }),
  setPassword: async (token: string, email: string, password: string) =>
    call<void>("POST", "/api/auth/setup", { passwordKey: await stretchPassword(password, email), token }),
  setupAccount: (token: string) => call<{ email: string }>("POST", "/api/auth/setup/account", { token }),
  unarchiveLink: (code: string) => call<Link>("POST", `/api/links/${code}/unarchive`),
  unitLogo: (unitId: number) => call<{ organization: boolean; own: boolean }>("GET", `/api/units/${unitId}/qr-logo`),
  unitLogoPreview: (unitId: number) => svg(`/api/units/${unitId}/qr-preview`),
  unitVisitHours: (unitId: number, days: number) =>
    call<HourlyVisits>("GET", `/api/units/${unitId}/visits/hours?days=${days}`),
  unitVisits: (unitId: number, days: number | null, by: VisitSplit | null = null) =>
    call<UnitVisits>("GET", `/api/units/${unitId}/visits${visitQuery(days, by)}`),
  updateLinkDetails: (code: string, name: string, note: string) =>
    call<Link>("PUT", `/api/links/${code}/details`, { name, note }),
  uploadLinkLogo: (code: string, file: File) => upload(`/api/links/${code}/qr-logo`, file),
  uploadUnitLogo: (unitId: number, file: File) => upload(`/api/units/${unitId}/qr-logo`, file),
  visits: (code: string, days: number | null = null, by: VisitSplit | null = null) =>
    call<ComparedVisits>("GET", `/api/links/${code}/visits${visitQuery(days, by)}`)
};

export {
  ApiFailure,
  type ApiKey,
  api,
  type ComparedVisits,
  type DayCount,
  type DeletedLink,
  type FoundLink,
  type HistoryEntry,
  type HourlyVisits,
  type Integrations,
  type JobRun,
  type Link,
  type LinkGroup,
  type LogoChoice,
  type Me,
  type Member,
  type Organization,
  type OrganizationSettings,
  type Preview,
  type ReservedCode,
  type Role,
  type SafetyLink,
  type UnitMembership,
  type UnitOverview,
  type UnitVisits,
  type VisitSeries,
  type VisitSource,
  type VisitSplit,
  type Visits
};
