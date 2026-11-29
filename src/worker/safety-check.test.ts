import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { recheckTargets } from "./safety";
import { bearer, startHarness, tokenOf } from "./test-harness";

let h: Awaited<ReturnType<typeof startHarness>>;
beforeAll(async () => {
  h = await startHarness();
});
afterAll(() => h.dispose());
beforeEach(() => h.reset());

const TARGET = "https://drive.example.org/de-cuong.pdf";
const PHISHING = "https://dang-nhap-ou.example/login";
const PASSWORD = "mat-khau-du-dai";
const DAY_ONE = new Date("2027-03-02T00:00:00Z");

type Browser = ReturnType<typeof h.client>;

/** The administrator - a Unit Manager of Unit 1 too - with the Link `de-cuong`, which Google then lists. */
const withListedLink = async () => {
  const admin = await h.signedInAdmin();
  await admin.post("/api/links", { code: "de-cuong", name: "Đề cương", target: TARGET, unitId: 1 });
  h.unsafe.add(TARGET);
  await recheckTargets(h.store, h.checkSafety, DAY_ONE);
  return admin;
};

const member = async (admin: Browser, unitId: number, email: string) => {
  const added = await admin.post(`/api/units/${unitId}/members`, { email });
  const browser = h.client();
  const { setupUrl } = (await added.json()) as { setupUrl: string };
  await browser.setup(tokenOf(setupUrl), email, PASSWORD);
  await browser.login(email, PASSWORD);
  return browser;
};

const exempt = (admin: Browser, expectedTarget = TARGET) =>
  admin.put("/api/admin/links/de-cuong/safety-exemption", { exempt: true, expectedTarget });

const historyOf = async (browser: Browser) =>
  ((await (await browser.get("/api/links/de-cuong/history")).json()) as { history: { kind: string }[] }).history;

describe("the Safety Check switched off for the Organization", () => {
  it("looks nothing up and warns nobody, keeping the marks for when it is on again", async () => {
    const admin = await withListedLink();
    expect(await (await admin.put("/api/admin/safety-check", { enabled: false })).json()).toEqual({ enabled: false });

    expect((await h.client().get("/de-cuong")).status).toBe(302);
    expect(await (await admin.get("/api/links/de-cuong")).json()).toMatchObject({
      unsafeSince: null,
      warnsVisitors: false
    });
    h.unsafe.add(PHISHING);
    expect((await admin.post("/api/links", { name: "Lừa", target: PHISHING, unitId: 1 })).status).toBe(201);

    await admin.put("/api/admin/safety-check", { enabled: true });
    expect((await h.client().get("/de-cuong")).status).toBe(200);
  });

  it("is a System Administrator's switch alone, and survives a change of settings", async () => {
    const admin = await withListedLink();
    const thanh = await member(admin, 1, "thanh@example.org");
    expect((await thanh.put("/api/admin/safety-check", { enabled: false })).status).toBe(403);
    expect((await admin.put("/api/admin/safety-check", { enabled: "no" })).status).toBe(422);

    await admin.put("/api/admin/safety-check", { enabled: false });
    await admin.put("/api/admin/settings", { name: "Trường Đại học Ví dụ" });
    expect((await h.store.getOrganization()).safetyCheckEnabled).toBe(false);
  });
});

describe("a listed Target saved anyway", () => {
  it("is kept by a person, marked from the start and warning visitors, and recorded", async () => {
    const admin = await h.signedInAdmin();
    h.unsafe.add(TARGET);

    const created = await admin.post("/api/links", {
      code: "de-cuong",
      name: "Đề cương",
      saveUnsafe: true,
      target: TARGET,
      unitId: 1
    });
    expect(created.status).toBe(201);
    expect(await created.json()).toMatchObject({ safetyExempt: false, warnsVisitors: true });
    expect((await h.client().get("/de-cuong")).status).toBe(200);
    expect(await historyOf(admin)).toMatchObject([{ change: "saved-unsafe", kind: "safety", target: TARGET }]);
  });

  it("on a change of Target too, but never by an API Key", async () => {
    const admin = await h.signedInAdmin();
    await admin.post("/api/links", { code: "de-cuong", name: "Đề cương", target: TARGET, unitId: 1 });
    h.unsafe.add(PHISHING);
    const { key } = (await (await admin.post("/api/units/1/keys", { name: "CRM" })).json()) as { key: string };
    const app = h.client();

    const byKey = await app.put(
      "/api/links/de-cuong/target",
      { saveUnsafe: true, target: PHISHING },
      { headers: bearer(key) }
    );
    expect(await byKey.json()).toEqual({ error: "bad-target", problem: "unsafe" });
    const created = await app.post(
      "/api/links",
      { name: "Lừa", saveUnsafe: true, target: PHISHING },
      { headers: bearer(key) }
    );
    expect(created.status).toBe(422);

    const changed = await admin.put("/api/links/de-cuong/target", { saveUnsafe: true, target: PHISHING });
    expect(await changed.json()).toMatchObject({ target: PHISHING, warnsVisitors: true });
    expect((await h.client().get("/de-cuong")).status).toBe(200);
  });
});

describe("a Safety Exemption", () => {
  it("sends visitors on, while the daily check keeps looking the Target up", async () => {
    const admin = await withListedLink();

    const given = await exempt(admin);
    expect(await given.json()).toMatchObject({ safetyExempt: true, warnsVisitors: false });
    expect((await h.client().get("/de-cuong")).headers.get("location")).toBe(TARGET);

    expect(await recheckTargets(h.store, h.checkSafety, new Date("2027-03-03T00:00:00Z"))).toBe(1);
    expect(await (await admin.get("/api/links/de-cuong")).json()).toMatchObject({
      safetyExempt: true,
      unsafeSince: DAY_ONE.toISOString()
    });
    expect(await historyOf(admin)).toMatchObject([{ change: "exempted", kind: "safety" }]);
  });

  it("is given by a System Administrator only, for the Target they saw, and only once it is listed", async () => {
    const admin = await withListedLink();
    const thanh = await member(admin, 1, "thanh@example.org");
    expect((await thanh.put("/api/admin/links/de-cuong/safety-exemption", { exempt: true })).status).toBe(403);
    expect((await exempt(admin, "https://khac.example.org/")).status).toBe(409);

    h.unsafe.clear();
    await recheckTargets(h.store, h.checkSafety, new Date("2027-03-03T00:00:00Z"));
    expect(await (await exempt(admin)).json()).toEqual({ error: "not-unsafe" });
  });

  it("ends with a change of Target, which is checked again, and says so in the history", async () => {
    const admin = await withListedLink();
    await exempt(admin);
    const thanh = await member(admin, 1, "thanh@example.org");
    h.unsafe.add(PHISHING);

    expect((await thanh.put("/api/links/de-cuong/target", { target: PHISHING })).status).toBe(422);
    await thanh.put("/api/links/de-cuong/target", { target: `${TARGET}?v=2` });
    expect(await (await thanh.get("/api/links/de-cuong")).json()).toMatchObject({ safetyExempt: false });
    expect((await historyOf(thanh)).map((entry) => entry.kind)).toEqual(["target", "safety", "safety"]);
    expect(await historyOf(thanh)).toMatchObject([{}, { change: "exemption-ended" }, { change: "exempted" }]);

    // Back to the old Target, the old exemption does not come back with it: it is listed, so refused.
    expect(await (await thanh.put("/api/links/de-cuong/target", { target: TARGET })).json()).toEqual({
      error: "bad-target",
      problem: "unsafe"
    });
  });

  it("is withdrawn by a System Administrator, warning visitors again", async () => {
    const admin = await withListedLink();
    await exempt(admin);

    const withdrawn = await admin.put("/api/admin/links/de-cuong/safety-exemption", { exempt: false });
    expect(await withdrawn.json()).toMatchObject({ safetyExempt: false, warnsVisitors: true });
    expect((await h.client().get("/de-cuong")).status).toBe(200);
    expect(await historyOf(admin)).toMatchObject([{ change: "unexempted" }, { change: "exempted" }]);
  });

  it("travels in the export", async () => {
    const admin = await withListedLink();
    await exempt(admin);
    const snapshot = (await (await admin.get("/api/admin/export")).json()) as {
      tables: Record<string, Record<string, unknown>[]>;
    };
    expect(snapshot.tables.links).toMatchObject([{ safety_exempt_target: TARGET }]);
    expect(snapshot.tables.safety_changes).toMatchObject([{ change: "exempted" }]);
    expect(snapshot.tables.organization).toMatchObject([{ safety_check_enabled: 1 }]);
  });
});

describe("the Integrations", () => {
  it("say to a System Administrator what is set up, how the daily check last ran, and which Links it marked", async () => {
    const admin = await withListedLink();
    await admin.post("/api/links", { code: "khac", name: "Khác", target: "https://khac.example.org/", unitId: 1 });

    const shown = await admin.get("/api/admin/integrations");
    expect(await shown.json()).toEqual({
      analyticsEngine: { lastRun: null, missing: [], problem: null, status: "absent" },
      logos: { problem: null, status: "working" },
      safeBrowsing: {
        enabled: true,
        lastRun: { detail: "", ok: true, ranAt: DAY_ONE.toISOString() },
        problem: null,
        status: "working"
      },
      safetyLinks: [
        {
          code: "de-cuong",
          exempt: false,
          name: "Đề cương",
          target: TARGET,
          unitName: "Journal & Press",
          unsafeSince: DAY_ONE.toISOString()
        }
      ]
    });
  });

  it("keep a failed lookup in the last run, and are for a System Administrator only", async () => {
    const admin = await withListedLink();
    await recheckTargets(h.store, () => Promise.resolve(null), new Date("2027-03-03T00:00:00Z"));
    expect(await (await admin.get("/api/admin/integrations")).json()).toMatchObject({
      safeBrowsing: { lastRun: { detail: "1 of 1 not looked up", ok: false } }
    });

    const thanh = await member(admin, 1, "thanh@example.org");
    expect((await thanh.get("/api/admin/integrations")).status).toBe(403);
    expect((await h.client().get("/api/admin/integrations")).status).toBe(401);
  });
});

describe("an installation without a Safe Browsing key", () => {
  let bare: Awaited<ReturnType<typeof startHarness>>;
  beforeAll(async () => {
    bare = await startHarness({ safetyKey: false });
  });
  afterAll(() => bare.dispose());

  it("trusts no mark left from when it had one, and says the Integration is absent", async () => {
    await bare.reset();
    const admin = await bare.signedInAdmin();
    await admin.post("/api/links", { code: "de-cuong", name: "Đề cương", target: TARGET, unitId: 1 });
    const link = await bare.store.findLink("de-cuong");
    await bare.store.setLinkUnsafe(link?.id ?? 0, DAY_ONE);

    expect((await bare.client().get("/de-cuong")).status).toBe(302);
    expect(await (await admin.get("/api/admin/integrations")).json()).toMatchObject({
      safeBrowsing: { enabled: true, status: "absent" }
    });
  });
});
