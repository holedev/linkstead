/**
 * When a Link warns its visitors instead of sending them on (CONTEXT.md: Safety Check, Unsafe
 * Link, Safety Exemption; ADR-0010). Kept in one place so the redirect, the API and the UI agree.
 */

/** What a Link carries of the Safety Check. */
type SafetyMark = {
  target: string;
  /** Since when the Safety Check has found the Target listed, or null. */
  unsafeSince: Date | string | null;
  /** The Target a System Administrator exempted, or null. */
  safetyExemptTarget: string | null;
};

/** An exemption holds for the Target it was given for, and for no other. */
const isExempt = (link: Pick<SafetyMark, "target" | "safetyExemptTarget">): boolean =>
  link.safetyExemptTarget !== null && link.safetyExemptTarget === link.target;

/**
 * Whether visitors meet the warning. Never while the Safety Check is off - for the Organization or
 * for want of a key: a mark nobody keeps up to date is not trusted.
 */
const warnsVisitors = (link: SafetyMark, checking: boolean): boolean =>
  checking && link.unsafeSince !== null && !isExempt(link);

/** What went into a Link's history about its safety. */
const SAFETY_CHANGES = ["exempted", "unexempted", "exemption-ended", "saved-unsafe"] as const;
type SafetyChange = (typeof SAFETY_CHANGES)[number];

/**
 * An address Google lists for testing, so a lookup of it shows whether the key works
 * (developers.google.com/safe-browsing/v4/lists).
 */
const SAFE_BROWSING_TEST_URL = "http://malware.testing.google.test/testing/malware/";

export { isExempt, SAFE_BROWSING_TEST_URL, SAFETY_CHANGES, type SafetyChange, type SafetyMark, warnsVisitors };
