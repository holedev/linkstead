import type { Probe } from "../domain/integration";
import { SAFE_BROWSING_TEST_URL } from "../domain/safety";
import type { LinkToCheck, Store } from "./store";

/**
 * Whether a Target is safe to send people to. A Link under the Organization's domain that leads to a
 * phishing page borrows the Organization's name, so a Target is checked on its way in, and every Target
 * is checked again each day - a domain can change hands long after its Link was printed.
 */

/**
 * Looks addresses up and answers the ones listed as unsafe, or null when the lookup could not be
 * made. Null lets the work go on: an unreachable list must not stop a Unit changing its Target.
 */
type SafetyCheck = (urls: readonly string[]) => Promise<ReadonlySet<string> | null>;

/** Google's limit for one lookup. */
const LOOKUP_SIZE = 500;
const TIMEOUT_MS = 5000;

const THREAT_TYPES = ["MALWARE", "SOCIAL_ENGINEERING", "UNWANTED_SOFTWARE", "POTENTIALLY_HARMFUL_APPLICATION"];

type LookupAnswer = { matches?: { threat?: { url?: unknown } }[]; error?: { message?: unknown } };

const lookUp = (apiKey: string, fetcher: typeof fetch, urls: readonly string[]) =>
  fetcher(`https://safebrowsing.googleapis.com/v4/threatMatches:find?key=${apiKey}`, {
    body: JSON.stringify({
      client: { clientId: "linkstead", clientVersion: "1" },
      threatInfo: {
        platformTypes: ["ANY_PLATFORM"],
        threatEntries: urls.map((url) => ({ url })),
        threatEntryTypes: ["URL"],
        threatTypes: THREAT_TYPES
      }
    }),
    headers: { "Content-Type": "application/json" },
    method: "POST",
    signal: AbortSignal.timeout(TIMEOUT_MS)
  });

/**
 * Google Safe Browsing's Lookup API (v4), with a key from Google Cloud. Plain `fetch`, so it runs
 * wherever the Worker is moved to (ADR-0001). The key is a setting, never written into the code.
 */
const googleSafeBrowsing =
  (apiKey: string, fetcher: typeof fetch = fetch): SafetyCheck =>
  async (urls) => {
    if (urls.length === 0) {
      return new Set();
    }
    try {
      const response = await lookUp(apiKey, fetcher, urls);
      if (!response.ok) {
        return null;
      }
      const answer = (await response.json()) as LookupAnswer;
      const listed = (answer.matches ?? []).map((match) => match.threat?.url);
      return new Set(listed.filter((url): url is string => typeof url === "string"));
    } catch {
      return null;
    }
  };

/**
 * Whether the key works: looks up the address Google lists for testing. A wrong key, or one whose
 * project has not enabled the API, would otherwise let every Target through without a word. The
 * problem is Google's own message, which never repeats the key.
 */
const probeSafeBrowsing =
  (apiKey: string, fetcher: typeof fetch = fetch): (() => Promise<Probe>) =>
  async () => {
    try {
      const response = await lookUp(apiKey, fetcher, [SAFE_BROWSING_TEST_URL]);
      if (response.ok) {
        return { ok: true };
      }
      const answer = (await response.json().catch(() => ({}))) as LookupAnswer;
      const message = typeof answer.error?.message === "string" ? answer.error.message : "";
      return { ok: false, problem: `HTTP ${response.status}${message ? `: ${message}` : ""}` };
    } catch (error) {
      return { ok: false, problem: error instanceof Error ? error.message : "unreachable" };
    }
  };

/**
 * The check to use now: none where no key is set up, or while a System Administrator has switched
 * it off for the Organization. Off, nothing is looked up and no mark is trusted.
 */
const activeSafetyCheck = async (store: Store, check: SafetyCheck | undefined): Promise<SafetyCheck | undefined> =>
  check && (await store.getOrganization()).safetyCheckEnabled ? check : undefined;

/** Whether a single Target is listed. Unknown - no check set up, or none possible - counts as not. */
const isListedUnsafe = async (check: SafetyCheck | undefined, target: string): Promise<boolean> =>
  (await check?.([target]))?.has(target) ?? false;

/**
 * The daily check: looks every Link's Target up again - exempt ones too, so their mark stays true
 * (ADR-0010) - marks the ones newly listed and clears the ones no longer listed. A lookup that
 * fails leaves its Links as they were. Its run is kept, for the System Administrator to see.
 * Answers how many Links are marked unsafe once it is done.
 */
const recheckTargets = async (store: Store, check: SafetyCheck, at: Date): Promise<number> => {
  const all = await store.listLinksToCheck();
  let unsafe = 0;
  let failed = 0;
  for (let start = 0; start < all.length; start += LOOKUP_SIZE) {
    const chunk: LinkToCheck[] = all.slice(start, start + LOOKUP_SIZE);
    const listed = await check([...new Set(chunk.map((link) => link.target))]);
    failed += listed ? 0 : chunk.length;
    for (const link of chunk) {
      const isUnsafe = listed ? listed.has(link.target) : link.unsafeSince !== null;
      if (listed && isUnsafe !== (link.unsafeSince !== null)) {
        await store.setLinkUnsafe(link.id, isUnsafe ? at : null);
      }
      unsafe += isUnsafe ? 1 : 0;
    }
  }
  await store.recordJobRun("safety-check", {
    detail: failed ? `${failed} of ${all.length} not looked up` : "",
    ok: failed === 0,
    ranAt: at
  });
  return unsafe;
};

export {
  activeSafetyCheck,
  googleSafeBrowsing,
  isListedUnsafe,
  LOOKUP_SIZE,
  probeSafeBrowsing,
  recheckTargets,
  type SafetyCheck
};
