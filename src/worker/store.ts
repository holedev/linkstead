/**
 * What the request handling needs from storage, and nothing about where storage lives.
 *
 * This seam is ADR-0001 in code: the app is written against `Store`, the Cloudflare adapter
 * (`store-d1.ts`) is one implementation of it, and moving to the Organization's servers means
 * writing another - not touching the handlers.
 */

import type { IntegrationJob, JobRun } from "../domain/integration";
import type { OrganizationSettings } from "../domain/organization";
import type { QrShape } from "../domain/qr-style";
import type { RedirectType } from "../domain/redirect";
import type { SafetyChange } from "../domain/safety";

type Role = "manager" | "member";

type LogoChoice = "inherit" | "none" | "custom";

type UnitRecord = { id: number; name: string; logoKey: string | null };

/**
 * Where logo files live, and nothing about where that is - R2 on Cloudflare, a folder elsewhere.
 * Keys are made by the app; the bytes were checked to be PNG or JPEG before they got here.
 */
type LogoFiles = {
  put: (key: string, bytes: Uint8Array) => Promise<void>;
  get: (key: string) => Promise<Uint8Array | null>;
  delete: (key: string) => Promise<void>;
};

/** How a Link presents itself when pasted somewhere, as its Unit set it. Empty means the Target's. */
type LinkPreview = { previewTitle: string; previewDescription: string; previewImage: string };

type OpenableLink = LinkPreview & {
  id: number;
  /** The Unit it belongs to, which an event of its Visit carries. */
  unitId: number;
  target: string;
  enabled: boolean;
  /** Deleted: it opens nowhere, and its code is never given out again (ADR-0004). */
  deleted: boolean;
  /** The Safety Check found the Target listed as unsafe. */
  unsafe: boolean;
  /** A System Administrator exempted this very Target (ADR-0010). */
  exempt: boolean;
  /** Past this it shows the expired notice (ADR-0006). */
  expiresAt: Date | null;
  /** Set when visitors must give a password first (`domain/link-password.ts`). */
  passwordHash: string | null;
  /** What it answers with when it sends the visitor on (ADR-0009). */
  redirectType: RedirectType;
  /** Whether it carries a Trailing Path on to its Target (ADR-0013). */
  pathForwarding: boolean;
};

type LinkRecord = LinkPreview & {
  id: number;
  code: string;
  name: string;
  note: string;
  target: string;
  unitId: number;
  enabled: boolean;
  /** Switched off by a System Administrator: only they switch it back on. */
  disabledBySystem: boolean;
  /** The Group it is sorted into, if any. */
  groupId: number | null;
  /** The QR's logo for this Link: the Unit's, none, or its own file under `logoKey`. */
  logoChoice: LogoChoice;
  logoKey: string | null;
  /** How much of the QR's logo box the logo fills, in percent. */
  logoScale: number;
  /** Every Visits the Link has had, all days together. */
  visits: number;
  createdAt: Date;
  /** Put away from the Unit's list. It still opens. */
  archivedAt: Date | null;
  /** Deleted (ADR-0004). Only a lookup by a System Administrator ever returns such a Link. */
  deletedAt: Date | null;
  /** Since when the daily check has found the Target listed as unsafe, if it has. */
  unsafeSince: Date | null;
  /** The Target a Safety Exemption was given for, if any; it holds only while it is the Target. */
  safetyExemptTarget: string | null;
  /** Past this it stops opening (ADR-0006). */
  expiresAt: Date | null;
  /** What its password is kept as, if it has one. Never leaves the server. */
  passwordHash: string | null;
  /** How its QR's modules are drawn. */
  qrShape: QrShape;
  /** What it answers with when it sends the visitor on (ADR-0009). */
  redirectType: RedirectType;
  /** Whether it carries a Trailing Path on to its Target (ADR-0013). */
  pathForwarding: boolean;
};

/** Who made a change: a person or an API Key, never both. */
type Author = { accountId: number | null; apiKeyId: number | null };

type AuthorName = { kind: "account"; email: string } | { kind: "key"; name: string } | null;

/**
 * One line of a Link's history: its Target or its Redirect Type was changed, its Path Forwarding
 * switched, it moved to another Unit, it was switched off or on, or it was deleted.
 */
type HistoryEntry = { at: Date; by: AuthorName } & (
  | { kind: "target"; oldTarget: string; newTarget: string }
  | { kind: "redirect"; oldType: RedirectType; newType: RedirectType }
  | { kind: "forwarding"; enabled: boolean }
  | { kind: "unit"; oldUnitName: string; newUnitName: string }
  | { kind: "status"; enabled: boolean; bySystem: boolean }
  | { kind: "safety"; change: SafetyChange; target: string }
  | { kind: "restored"; unitName: string }
  | { kind: "deleted" }
);

/** What became of a change to a membership. A Unit never loses its last Unit Manager. */
type MembershipOutcome = "done" | "last-manager" | "not-a-member";

type UnitOverview = { id: number; name: string; linkCount: number; managers: string[] };

type ReservedCode = { code: string; note: string; createdAt: Date };

/**
 * Everything an installation holds, in a form another can take in (ADR-0001): each table as plain
 * rows keyed by column name, so it does not depend on which database wrote it. Sign-in sessions,
 * unused one-time links and rate-limit counters are left out - they mean nothing elsewhere.
 */
type Snapshot = {
  version: 1;
  exportedAt: string;
  tables: Record<string, Record<string, unknown>[]>;
  /** Logo files by key, base64. Absent from an export made before logos existed. */
  logos?: Record<string, string>;
};

type DayVisits = { day: string; count: number };

/** Where Visits came from: a country (two letters) or a referring site; "" is "not known". */
/** The four ways a Visit is counted besides its day (ADR-0005, ADR-0008). */
type VisitSourceKind = "country" | "referrer" | "device" | "browser";

type VisitSource = { kind: VisitSourceKind; value: string; count: number };

/** Where a Visit came from: "" is "not known" for each. */
type VisitOrigin = { country: string; referrer: string; device: string; browser: string };

/** Counts the rollup adds, already gathered per Link and day (`worker/rollup.ts`). */
type VisitCounts = {
  totals: { linkId: number; day: string; count: number }[];
  sources: { linkId: number; day: string; kind: VisitSourceKind; value: string; count: number }[];
};

/** Which Visits to add up: one Link's or a whole Unit's, from a day on (`yyyy-mm-dd`) or ever. */
type VisitScope = ({ linkId: number } | { unitId: number }) & { since?: string; until?: string };

/**
 * What Visits per day may be split by, to compare: the Link, its Group, or one of the ways a Visit
 * is counted besides its day.
 */
type VisitSplit = "link" | "group" | VisitSourceKind;

/**
 * Visits of one day for one value of a split: a Link Code and its name, a Group's id and name
 * ("" for the Links in no Group), or a source's value twice. Without a split, key and label are "".
 */
type SplitDayVisits = { day: string; key: string; label: string; count: number };

/** A Deleted Link, for the System Administrator's list of them (ADR-0011). */
type DeletedLink = {
  code: string;
  name: string;
  target: string;
  unitId: number;
  unitName: string;
  /** Its Unit was dissolved since: it can only be restored to another. */
  unitDissolved: boolean;
  deletedAt: Date;
  deletedBy: string | null;
  visits: number;
};

/** A Link that is unsafe, exempt or both, for the System Administrator's list. */
type SafetyListing = {
  code: string;
  name: string;
  unitName: string;
  target: string;
  unsafeSince: Date | null;
  safetyExemptTarget: string | null;
};

/** A Link to look at again in the daily safety check. */
type LinkToCheck = { id: number; target: string; unsafeSince: Date | null };

type NewLink = {
  code: string;
  groupId?: number | null;
  name: string;
  note: string;
  target: string;
  unitId: number;
  /** 302 when left out. */
  redirectType?: RedirectType;
  /** Off when left out (ADR-0013). */
  pathForwarding?: boolean;
  createdByAccountId: number | null;
  createdByApiKeyId: number | null;
};

/** A Group: a Unit's own way of sorting its Links. */
type LinkGroup = { id: number; name: string; linkCount: number };

/** The Organization as kept: its settings, and the key of the logo its UI shows, if one was uploaded. */
type OrganizationRecord = OrganizationSettings & {
  uiLogoKey: string | null;
  /** Whether the Safety Check runs where a key exists. Not one of the settings the first run asks for. */
  safetyCheckEnabled: boolean;
};

type AccountRecord = {
  id: number;
  email: string;
  passwordHash: string | null;
  isSystemAdmin: boolean;
  lockedUntil: Date | null;
};

type Membership = { unitId: number; unitName: string; role: Role };

type MemberRecord = { email: string; role: Role; hasPassword: boolean };

type ApiKeyRecord = { id: number; name: string; createdAt: Date; revokedAt: Date | null };

type Store = {
  // ── Opening a Link ────────────────────────────────────────────────────────
  /** The Link behind a normalised Link Code, or null when there is none. */
  findLinkByCode: (code: string) => Promise<OpenableLink | null>;
  /**
   * Adds one Visit to a Link's count for a day (`yyyy-mm-dd`), and to the counts of where it came
   * from ("" when not known). Where Visits go to Analytics Engine, the rollup adds them instead.
   */
  recordVisit: (linkId: number, day: string, origin: VisitOrigin) => Promise<void>;
  /** How far the Analytics Engine Visits have been added in, or null before the first rollup. */
  visitRollupMark: () => Promise<Date | null>;
  /**
   * Adds counts gathered from Analytics Engine and moves the mark to `through`, together or not at
   * all. Counts for a Link that does not exist here are dropped.
   */
  addVisitCounts: (counts: VisitCounts, through: Date) => Promise<void>;

  // ── Links ─────────────────────────────────────────────────────────────────
  /** Whether the administrators hold this code back, on top of the system's own list. */
  isReservedCode: (code: string) => Promise<boolean>;
  /** Null when the Link Code is already taken - by any Link, open, switched off or deleted. */
  createLink: (link: NewLink) => Promise<LinkRecord | null>;
  /** A Unit's Links, archived ones included, deleted ones not. */
  listLinksByUnit: (unitId: number) => Promise<LinkRecord[]>;
  /** The whole Link behind a normalised Link Code - also a deleted one, which the caller turns away. */
  findLink: (code: string) => Promise<LinkRecord | null>;
  /** Puts a Link away from the Unit's list, or back with null. It keeps opening either way. */
  setLinkArchived: (linkId: number, at: Date | null) => Promise<void>;
  /**
   * Deletes a Link: from now on it opens nowhere and is listed nowhere, but its row - and so its
   * Link Code - stays, never to be given out again (ADR-0004). False when it was already deleted.
   */
  deleteLink: (deletion: { linkId: number; byAccountId: number; at: Date }) => Promise<boolean>;
  /** Every Deleted Link, most recently deleted first. */
  listDeletedLinks: () => Promise<DeletedLink[]>;
  /**
   * Brings a Deleted Link back into a live Unit, switched off, recording the deletion it undoes
   * and the restoration - and the move, when it goes to another Unit (ADR-0011). False when it was
   * not deleted, or the Unit is not live.
   */
  restoreLink: (restore: { linkId: number; toUnitId: number; byAccountId: number; at: Date }) => Promise<boolean>;
  /**
   * Removes a Deleted Link for good, with its history and its Visits, freeing its Link Code
   * (ADR-0011). False, and nothing goes, when it is not deleted.
   */
  purgeLink: (linkId: number) => Promise<boolean>;
  /** Every Link that is not deleted, for the daily safety check of its Target. */
  listLinksToCheck: () => Promise<LinkToCheck[]>;
  /** Sets the password visitors must give, as its stored form, or none with null. */
  setLinkPassword: (linkId: number, passwordHash: string | null) => Promise<void>;
  /** Sets when the Link stops opening, or never with null. */
  setLinkExpiry: (linkId: number, expiresAt: Date | null) => Promise<void>;
  setLinkQrShape: (linkId: number, shape: QrShape) => Promise<void>;
  /** Wrong passwords given for a Link in a minute (minutes since 1970). */
  passwordFailures: (linkId: number, minute: number) => Promise<number>;
  /** Counts one more wrong password in a minute, forgetting earlier minutes. */
  countPasswordFailure: (linkId: number, minute: number) => Promise<void>;
  /** Marks a Link's Target as found unsafe since a moment, or clears that with null. */
  setLinkUnsafe: (linkId: number, since: Date | null) => Promise<void>;
  /**
   * Replaces the Target and records the change, together or not at all. False when the Target was no
   * longer `oldTarget` - somebody else changed it first, and nothing is written. A Safety Exemption
   * ends with it, recorded; `unsafeSince` is the new Target's mark - null unless it was saved
   * although listed.
   */
  changeTarget: (change: {
    linkId: number;
    oldTarget: string;
    newTarget: string;
    unsafeSince: Date | null;
    by: Author;
    at: Date;
  }) => Promise<boolean>;
  /**
   * Gives a Safety Exemption for the Link's Target, or withdraws it, and records it. False when the
   * Target is no longer `target`, or nothing would change.
   */
  setSafetyExemption: (change: {
    linkId: number;
    target: string;
    exempt: boolean;
    byAccountId: number;
    at: Date;
  }) => Promise<boolean>;
  /** Writes a line of the Link's safety history. */
  recordSafetyChange: (change: {
    linkId: number;
    change: SafetyChange;
    target: string;
    by: Author;
    at: Date;
  }) => Promise<void>;
  /** Every Link not deleted that is marked unsafe or exempt, by Link Code. */
  listSafetyLinks: () => Promise<SafetyListing[]>;
  /**
   * Sets the Redirect Type and records the change, together or not at all. False when it was
   * already that type, and nothing is written.
   */
  setLinkRedirect: (change: { linkId: number; type: RedirectType; by: Author; at: Date }) => Promise<boolean>;
  /**
   * Switches Path Forwarding and records it, together or not at all. False when it was already so,
   * and nothing is written (ADR-0013).
   */
  setLinkForwarding: (change: { linkId: number; enabled: boolean; by: Author; at: Date }) => Promise<boolean>;
  /** Switches a Link off or on and records it. False when it was already in that state. */
  setLinkStatus: (change: {
    linkId: number;
    enabled: boolean;
    bySystem: boolean;
    by: Author;
    at: Date;
  }) => Promise<boolean>;
  /** Rewords the Link Name and its note. The Link Code and the Target are not this method's to touch. */
  updateLinkDetails: (linkId: number, name: string, note: string) => Promise<void>;
  /** Sets how the Link presents itself when pasted somewhere. Empty parts follow the Target. */
  updateLinkPreview: (linkId: number, preview: LinkPreview) => Promise<void>;
  /** The per-Link choice of logo for its QR. `logoKey` is set only with `custom`. */
  setLinkLogo: (linkId: number, choice: LogoChoice, logoKey: string | null) => Promise<void>;
  /** How much of the QR's logo box the Link's logo fills, in percent. */
  setLinkLogoScale: (linkId: number, scale: number) => Promise<void>;
  /** Every logo file a Unit or a Link points at, for the export. */
  listLogoKeys: () => Promise<string[]>;
  /** Every change of Target and of Redirect Type, every move, switch-off and -on, newest first. */
  listHistory: (linkId: number) => Promise<HistoryEntry[]>;
  /** Visits per day, oldest first. Days with none have no row. */
  listVisits: (linkId: number) => Promise<DayVisits[]>;

  /**
   * Gives a Link to another Unit and records it; its address does not change. False when the
   * Link was no longer in `fromUnitId`.
   */
  moveLink: (move: {
    linkId: number;
    fromUnitId: number;
    toUnitId: number;
    byAccountId: number;
    at: Date;
  }) => Promise<boolean>;

  /** Visits of every Link a Unit owns, by Link Code then day. */
  listVisitsByUnit: (unitId: number) => Promise<{ code: string; day: string; count: number }[]>;
  /** Visits of every Link a Unit owns, by Link Code, day, and where they came from. */
  listVisitSourcesByUnit: (
    unitId: number
  ) => Promise<{ code: string; day: string; kind: VisitSourceKind; value: string; count: number }[]>;
  /** Visits added up by country and by referring site, most first. */
  listVisitSources: (scope: VisitScope) => Promise<VisitSource[]>;
  /** A Unit's Visits per day, all its Links together, oldest first. */
  listUnitVisitDays: (unitId: number, since?: string) => Promise<DayVisits[]>;
  /** Visits per day within the scope's days, oldest first, split by `by` or all together. */
  listVisitDaysBy: (scope: VisitScope, by: VisitSplit | null) => Promise<SplitDayVisits[]>;
  /** A Unit's most opened Links over a stretch of days, most first. */
  listUnitTopLinks: (
    unitId: number,
    since: string | undefined,
    limit: number
  ) => Promise<{ code: string; name: string; count: number }[]>;

  // ── The whole installation ────────────────────────────────────────────────
  /** The Organization's settings - the defaults in `domain/organization.ts` until any are saved. */
  getOrganization: () => Promise<OrganizationRecord>;
  saveOrganization: (organization: OrganizationRecord, at: Date) => Promise<void>;
  /** Keeps how a scheduled job's last run went, replacing the one before. */
  recordJobRun: (job: IntegrationJob, run: NonNullable<JobRun>) => Promise<void>;
  /** The last run of each job, null for one that never ran. */
  listJobRuns: () => Promise<Record<IntegrationJob, JobRun>>;
  exportAll: (at: Date) => Promise<Snapshot>;
  /**
   * Takes a snapshot into an installation nobody has used yet. `not-empty` when a Account or a
   * Link already exists; `bad-snapshot` when it cannot be read, in which case nothing is kept.
   */
  importAll: (snapshot: Snapshot) => Promise<"done" | "not-empty" | "bad-snapshot">;

  // ── Group ──────────────────────────────────────────────────────────────────
  /** A Unit's Group by name, each with how many Links it holds. */
  listGroups: (unitId: number) => Promise<LinkGroup[]>;
  findGroup: (unitId: number, groupId: number) => Promise<{ id: number; name: string } | null>;
  /** Null when the Unit already has a Group of that name. */
  createGroup: (unitId: number, name: string) => Promise<{ id: number; name: string } | null>;
  renameGroup: (unitId: number, groupId: number, name: string) => Promise<"done" | "taken" | "unknown">;
  /** Removes a Group; its Links stay, in no Group. False when there is no such Group in the Unit. */
  deleteGroup: (unitId: number, groupId: number) => Promise<boolean>;
  /** Sorts a Link into a Group of its own Unit, or into none. The caller checks the Group is its. */
  setLinkGroup: (linkId: number, groupId: number | null) => Promise<void>;

  // ── Reserved Code ─────────────────────────────────────────────────────────
  listReservedCodes: () => Promise<ReservedCode[]>;
  /** False when the code is already held back. */
  addReservedCode: (code: string, note: string) => Promise<boolean>;
  removeReservedCode: (code: string) => Promise<boolean>;

  // ── Accounts ──────────────────────────────────────────────────────────────
  findAccountByEmail: (email: string) => Promise<AccountRecord | null>;
  findAccountById: (id: number) => Promise<AccountRecord | null>;
  createAccount: (email: string, isSystemAdmin: boolean) => Promise<AccountRecord>;
  countSystemAdmins: () => Promise<number>;
  /** Every System Administrator, by email. */
  listSystemAdmins: () => Promise<{ email: string; hasPassword: boolean }[]>;
  /** Makes an account a System Administrator. False when it already is one. */
  grantSystemAdmin: (accountId: number) => Promise<boolean>;
  /**
   * Takes the role away. `last-admin`, and nothing changes, when nobody else holds it: the system
   * is never left without a System Administrator.
   */
  revokeSystemAdmin: (accountId: number) => Promise<"done" | "last-admin" | "not-an-admin">;
  /** Sets the password and forgets every failed attempt and lock before it. */
  setPassword: (accountId: number, passwordHash: string) => Promise<void>;
  /** Counts one more wrong password and returns the new consecutive total. */
  addLoginFailure: (accountId: number) => Promise<number>;
  lockAccount: (accountId: number, until: Date) => Promise<void>;
  clearLoginFailures: (accountId: number) => Promise<void>;

  // ── One-time password links ───────────────────────────────────────────────
  createPasswordSetup: (tokenHash: string, accountId: number, expiresAt: Date) => Promise<void>;
  findPasswordSetup: (tokenHash: string) => Promise<{ accountId: number; expiresAt: Date; usedAt: Date | null } | null>;
  markPasswordSetupUsed: (tokenHash: string, at: Date) => Promise<void>;

  // ── Sessions ──────────────────────────────────────────────────────────────
  createSession: (tokenHash: string, accountId: number, expiresAt: Date) => Promise<void>;
  findSession: (tokenHash: string) => Promise<{ accountId: number; expiresAt: Date } | null>;
  deleteSession: (tokenHash: string) => Promise<void>;
  deleteSessionsOfAccount: (accountId: number) => Promise<void>;

  // ── Unit and their members ──────────────────────────────────────────────
  /** Every Unit that has not been dissolved. */
  listUnits: () => Promise<{ id: number; name: string }[]>;
  unitExists: (unitId: number) => Promise<boolean>;
  findUnit: (unitId: number) => Promise<UnitRecord | null>;
  /** The Unit's own default logo for its QR, or null to follow the Organization's. */
  setUnitLogo: (unitId: number, logoKey: string | null) => Promise<void>;
  /** Every live Unit with how many Links it owns and who manages it. */
  listUnitOverviews: () => Promise<UnitOverview[]>;
  /** Null when the name is taken - also by a Unit that was dissolved. */
  createUnit: (name: string) => Promise<{ id: number; name: string } | null>;
  /**
   * Folds one live Unit into another, in one transaction: its Links move (each noting it in its
   * history), its API Key keep working for the other, its members join it - keeping the higher
   * role where someone was in both - its default logo is kept if the other has none, and it is
   * then dissolved. The caller checks first that both exist and differ.
   */
  mergeUnit: (merge: {
    fromUnitId: number;
    intoUnitId: number;
    byAccountId: number;
    at: Date;
  }) => Promise<{ links: number; members: number; keys: number }>;
  /**
   * Dissolves a Unit: its members leave and its API Key stop working. False, and nothing
   * changes, while it still owns a Link.
   */
  dissolveUnit: (unitId: number, at: Date) => Promise<boolean>;
  /**
   * Renames a Unit that has not been dissolved. "taken" while another Unit, dissolved ones
   * included, has the name; the old name is free again afterwards.
   */
  renameUnit: (unitId: number, name: string) => Promise<"done" | "taken" | "unknown">;
  listMemberships: (accountId: number) => Promise<Membership[]>;
  findRole: (accountId: number, unitId: number) => Promise<Role | null>;
  listMembers: (unitId: number) => Promise<MemberRecord[]>;
  /** False when the account already belongs to that Unit. */
  addMembership: (accountId: number, unitId: number, role: Role) => Promise<boolean>;
  removeMembership: (accountId: number, unitId: number) => Promise<MembershipOutcome>;
  setMembershipRole: (accountId: number, unitId: number, role: Role) => Promise<MembershipOutcome>;

  // ── API Key ──────────────────────────────────────────────────────────────
  createApiKey: (key: { unitId: number; name: string; keyHash: string; createdByAccountId: number }) => Promise<number>;
  /** Every key a Unit ever had, newest first - never the key itself, which is not kept. */
  listApiKeys: (unitId: number) => Promise<ApiKeyRecord[]>;
  /** The key behind a hash, unless it has been revoked. */
  findActiveApiKey: (keyHash: string) => Promise<{ id: number; unitId: number } | null>;
  /** False when that Unit has no such live key. */
  revokeApiKey: (keyId: number, unitId: number, at: Date) => Promise<boolean>;
  /** Counts one call by a key in a minute (minutes since 1970) and returns that minute's total. */
  countApiCall: (apiKeyId: number, minute: number) => Promise<number>;
};

export type {
  AccountRecord,
  ApiKeyRecord,
  Author,
  AuthorName,
  DayVisits,
  DeletedLink,
  HistoryEntry,
  LinkGroup,
  LinkPreview,
  LinkRecord,
  LinkToCheck,
  LogoChoice,
  LogoFiles,
  MemberRecord,
  Membership,
  MembershipOutcome,
  NewLink,
  OpenableLink,
  OrganizationRecord,
  ReservedCode,
  Role,
  SafetyListing,
  Snapshot,
  SplitDayVisits,
  Store,
  UnitOverview,
  UnitRecord,
  VisitCounts,
  VisitOrigin,
  VisitScope,
  VisitSource,
  VisitSourceKind,
  VisitSplit
};
