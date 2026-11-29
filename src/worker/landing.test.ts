import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { ORIGIN, startHarness } from "./test-harness";

let h: Awaited<ReturnType<typeof startHarness>>;
beforeAll(async () => {
  h = await startHarness();
});
afterAll(() => h.dispose());
beforeEach(() => h.reset());

/** Any address on another site, but the project's own, which every visitor page names. */
const ELSEWHERE = /(src|href)="https?:\/\/(?!github\.com\/holedev\/linkstead)/;
const SHORT = /short link|đường dẫn ngắn/i;

const landing = async () => await (await h.client().get("/")).text();

describe("the introduction at /", () => {
  it("draws its pictures in the page, with no script and nothing loaded from another site", async () => {
    const body = await landing();

    expect(body).toContain('class="ls-art ls-hero"');
    expect(body).toContain('class="ls-art ls-target-change"');
    expect(body).not.toContain("<script");
    expect(body).not.toMatch(ELSEWHERE);
  });

  it("names its own domain in the printed example", async () => {
    expect(await landing()).toContain(`${new URL(ORIGIN).host}/conference-2027`);
  });

  it("speaks of the Safety Check while it runs, and not once it is switched off", async () => {
    expect(await landing()).toContain('id="feature-safety"');

    const admin = await h.signedInAdmin();
    await admin.put("/api/admin/safety-check", { enabled: false });

    const body = await landing();
    expect(body).not.toContain('id="feature-safety"');
    expect(body).toContain('id="feature-target"');
  });

  it("says nothing of a Safety Check the installation has no key for", async () => {
    const bare = await startHarness({ safetyKey: false });
    try {
      expect(await (await bare.client().get("/")).text()).not.toContain('id="feature-safety"');
    } finally {
      await bare.dispose();
    }
  });

  it("speaks Vietnamese with English beneath when that is the Organization's language", async () => {
    const body = await landing();

    expect(body).toContain('<html lang="vi">');
    expect(body).toContain("Đổi đích có kiểm soát");
    expect(body).toContain("permanent links and QR codes");
    expect(body).not.toMatch(SHORT);
  });
});
