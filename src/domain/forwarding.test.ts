import { describe, expect, it } from "vitest";
import { forwardedTarget } from "./forwarding";

const GITHUB = "https://github.com/holedev";

describe("forwardedTarget", () => {
  it("leaves the Target as it is when there is no Trailing Path", () => {
    expect(forwardedTarget(GITHUB, "", "")).toBe(GITHUB);
    expect(forwardedTarget(GITHUB, "/", "")).toBe(GITHUB);
  });

  it("puts the Trailing Path into the Target's path, at any depth", () => {
    expect(forwardedTarget(GITHUB, "/x", "")).toBe("https://github.com/holedev/x");
    expect(forwardedTarget(GITHUB, "/x/issues/3", "")).toBe("https://github.com/holedev/x/issues/3");
    expect(forwardedTarget(`${GITHUB}/`, "/x", "")).toBe("https://github.com/holedev/x");
    expect(forwardedTarget("https://example.org", "/x", "")).toBe("https://example.org/x");
  });

  it("keeps a closing slash and the case as typed", () => {
    expect(forwardedTarget(GITHUB, "/Repo/", "")).toBe("https://github.com/holedev/Repo/");
  });

  it("carries the visitor's query after the Target's own, and the fragment last", () => {
    expect(forwardedTarget(GITHUB, "/x", "?tab=readme")).toBe("https://github.com/holedev/x?tab=readme");
    expect(forwardedTarget(GITHUB, "", "?tab=readme")).toBe("https://github.com/holedev?tab=readme");
    expect(forwardedTarget("https://site.example/p?lang=vi#top", "/x", "a=1")).toBe(
      "https://site.example/p/x?lang=vi&a=1#top"
    );
    expect(forwardedTarget("https://site.example/p?q=a%20b", "", "?r=1")).toBe("https://site.example/p?q=a%20b&r=1");
  });

  it("passes encoded characters on as they came", () => {
    expect(forwardedTarget(GITHUB, "/a%20b", "")).toBe("https://github.com/holedev/a%20b");
  });

  // Otherwise an address under the Organization's domain leads to someone else's page on the site.
  it("refuses a Trailing Path that would climb above the Target's path", () => {
    for (const trailing of [
      "/..",
      "/../evil",
      "/x/../../evil",
      "/%2e%2e/evil",
      "/%2E%2e/evil",
      "/.%2e/evil",
      "/./x",
      "/..%2Fevil",
      "/x%2F..%2F..%2Fevil",
      "/%5C..%5Cevil",
      "/%E0%A4%A"
    ]) {
      expect(forwardedTarget(GITHUB, trailing, "")).toBeNull();
    }
  });
});
