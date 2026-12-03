import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { bearer, startHarness } from "./test-harness";

let h: Awaited<ReturnType<typeof startHarness>>;
beforeAll(async () => {
  h = await startHarness();
});
afterAll(() => h.dispose());
beforeEach(() => h.reset());

const TARGET = "https://github.com/holedev";
const FACEBOOK = { "user-agent": "facebookexternalhit/1.1" };

type Browser = Awaited<ReturnType<typeof h.signedInAdmin>>;

const create = async (browser: Browser, body: Record<string, unknown> = {}) =>
  browser.post("/api/links", { code: "git", name: "GitHub", pathForwarding: true, target: TARGET, unitId: 1, ...body });

const locationOf = async (path: string, headers?: Record<string, string>) => {
  const response = await h.client().get(path, { headers });
  return { location: response.headers.get("location"), status: response.status };
};

describe("Path Forwarding", () => {
  it("carries the Trailing Path and the query on to the Target", async () => {
    const admin = await h.signedInAdmin();
    expect(await (await create(admin)).json()).toMatchObject({ pathForwarding: true });

    expect(await locationOf("/git")).toEqual({ location: TARGET, status: 302 });
    expect(await locationOf("/git/")).toEqual({ location: TARGET, status: 302 });
    expect(await locationOf("/git/x")).toEqual({ location: `${TARGET}/x`, status: 302 });
    expect(await locationOf("/GIT/Repo/issues/3")).toEqual({ location: `${TARGET}/Repo/issues/3`, status: 302 });
    expect(await locationOf("/git/x?tab=readme")).toEqual({ location: `${TARGET}/x?tab=readme`, status: 302 });
    const opened = await h.client().get("/git/x");
    expect(opened.headers.get("cache-control")).toBe("no-store");
  });

  it("answers with the Link's own Redirect Type", async () => {
    const admin = await h.signedInAdmin();
    await create(admin, { redirectType: 301 });
    expect(await locationOf("/git/x")).toEqual({ location: `${TARGET}/x`, status: 301 });
  });

  it("is off unless chosen: a Trailing Path is then an unknown address, and the query is dropped", async () => {
    const admin = await h.signedInAdmin();
    expect(await (await create(admin, { pathForwarding: undefined })).json()).toMatchObject({ pathForwarding: false });

    expect(await locationOf("/git?tab=readme")).toEqual({ location: TARGET, status: 302 });
    expect(await locationOf("/git/")).toEqual({ location: TARGET, status: 302 });
    const unknown = await h.client().get("/git/x");
    expect(unknown.status).toBe(404);
    expect(unknown.headers.get("location")).toBeNull();
  });

  it("never reaches above the Target's path", async () => {
    const admin = await h.signedInAdmin();
    await create(admin);
    for (const path of ["/git/..%2Fevil", "/git/x%2F..%2F..%2Fevil", "/git/%5C..%5Cevil", "/git/%2e%2e/evil"]) {
      const response = await h.client().get(path);
      expect(response.status).toBe(404);
      expect(response.headers.get("location")).toBeNull();
    }
  });

  it("shows the same notice through a Trailing Path as the Link itself", async () => {
    const admin = await h.signedInAdmin();
    await create(admin);
    await admin.post("/api/links/git/disable");
    expect((await h.client().get("/git/x")).status).toBe(404);
    await admin.post("/api/links/git/enable");

    h.unsafe.add(TARGET);
    await admin.post("/api/links", {
      code: "listed",
      name: "Listed",
      pathForwarding: true,
      saveUnsafe: true,
      target: TARGET,
      unitId: 1
    });
    const warned = await h.client().get("/listed/x");
    expect(warned.status).toBe(200);
    expect(warned.headers.get("location")).toBeNull();
  });

  it("asks for the password first, and sends the visitor to the forwarded page after it", async () => {
    const admin = await h.signedInAdmin();
    await create(admin);
    await admin.put("/api/links/git/access", { password: "mo-cua-2027" });

    const asked = await h.client().get("/git/x");
    expect(asked.status).toBe(200);
    // The footer names linkstead's own repository; the Target and the forwarded page are not named.
    const page = await asked.text();
    expect(page).not.toContain(`"${TARGET}"`);
    expect(page).not.toContain(`${TARGET}/x`);

    const form = new URLSearchParams({ password: "mo-cua-2027" });
    const sent = await h.client().post("/git/x?tab=1", undefined, {
      bytes: new TextEncoder().encode(form.toString()),
      headers: { "content-type": "application/x-www-form-urlencoded" }
    });
    expect(sent.status).toBe(303);
    expect(sent.headers.get("location")).toBe(`${TARGET}/x?tab=1`);
  });

  it("counts a Visit of the Link and keeps nothing of the Trailing Path", async () => {
    const admin = await h.signedInAdmin();
    await create(admin);
    await h.client().get("/git/secret-token-123");
    await h.client().get("/git");

    const { visits } = (await (await admin.get("/api/links/git")).json()) as { visits: number };
    expect(visits).toBe(2);
    const sources = await h.db.prepare("SELECT value FROM daily_visit_sources").all<{ value: string }>();
    expect(sources.results.some(({ value }) => value.includes("secret"))).toBe(false);
  });

  it("gives a preview fetcher the forwarded page, not the Link's own preview", async () => {
    const admin = await h.signedInAdmin();
    await create(admin);
    await admin.put("/api/links/git/preview", { description: "Mọi repo", image: "", title: "GitHub của tôi" });
    h.pages.set(`${TARGET}/x`, '<meta property="og:title" content="Repo x">');

    const page = await (await h.client().get("/git/x", { headers: FACEBOOK })).text();
    expect(page).toContain('content="Repo x"');
    expect(page).not.toContain("GitHub của tôi");
    expect(page).toContain('<meta property="og:url" content="https://go.test/git/x">');
    expect(await (await h.client().get("/git", { headers: FACEBOOK })).text()).toContain("GitHub của tôi");
  });

  it("is switched by people, each switch recorded; an API Key chooses it at creation only", async () => {
    const admin = await h.signedInAdmin();
    await create(admin, { pathForwarding: false });
    expect((await admin.put("/api/links/git/forwarding", { enabled: true })).status).toBe(200);
    expect((await admin.put("/api/links/git/forwarding", { enabled: true })).status).toBe(200);
    expect(await locationOf("/git/x")).toEqual({ location: `${TARGET}/x`, status: 302 });
    await admin.put("/api/links/git/forwarding", { enabled: false });
    expect((await h.client().get("/git/x")).status).toBe(404);

    const { history } = (await (await admin.get("/api/links/git/history")).json()) as { history: object[] };
    expect(history).toEqual([
      expect.objectContaining({
        by: { email: "admin@example.org", kind: "account" },
        enabled: false,
        kind: "forwarding"
      }),
      expect.objectContaining({ enabled: true, kind: "forwarding" })
    ]);

    const refused = await admin.put("/api/links/git/forwarding", { enabled: "yes" });
    expect(refused.status).toBe(422);
    expect(await refused.json()).toEqual({ error: "bad-forwarding" });

    const { key } = (await (await admin.post("/api/units/1/keys", { name: "CRM" })).json()) as { key: string };
    const byKey = await h
      .client()
      .post(
        "/api/links",
        { code: "tu-crm", name: "CRM", pathForwarding: true, target: TARGET },
        { headers: bearer(key) }
      );
    expect(await byKey.json()).toMatchObject({ pathForwarding: true });
    expect(
      (await h.client().put("/api/links/tu-crm/forwarding", { enabled: false }, { headers: bearer(key) })).status
    ).toBe(403);
    expect(await (await create(admin, { code: "khac", pathForwarding: "yes" })).json()).toEqual({
      error: "bad-forwarding"
    });
  });
});
