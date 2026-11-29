import { describe, expect, it } from "vitest";
import { isExempt, warnsVisitors } from "./safety";

const LISTED = { safetyExemptTarget: null, target: "https://a.example/", unsafeSince: "2027-03-02T00:00:00Z" };

describe("whether a Link warns its visitors", () => {
  it("warns for a listed Target while the Safety Check runs, and never while it does not", () => {
    expect(warnsVisitors(LISTED, true)).toBe(true);
    expect(warnsVisitors(LISTED, false)).toBe(false);
    expect(warnsVisitors({ ...LISTED, unsafeSince: null }, true)).toBe(false);
  });

  it("does not warn for the Target an exemption was given for, and does for any other", () => {
    expect(warnsVisitors({ ...LISTED, safetyExemptTarget: LISTED.target }, true)).toBe(false);
    expect(isExempt({ safetyExemptTarget: "https://b.example/", target: LISTED.target })).toBe(false);
    expect(warnsVisitors({ ...LISTED, safetyExemptTarget: "https://b.example/" }, true)).toBe(true);
  });
});
