import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { startHarness, tokenOf } from "./test-harness";

let h: Awaited<ReturnType<typeof startHarness>>;
beforeAll(async () => {
  h = await startHarness();
});
afterAll(() => h.dispose());
beforeEach(() => h.reset());

const TARGET = "https://journalofscience.example.org/cfp";
const NEW_TARGET = "https://journalofscience.example.org/cfp-2028";
const PASSWORD = "mat-khau-du-dai";
const MINUTE = 60_000;
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 7]);

type Browser = ReturnType<typeof h.client>;

/** The administrator - a Unit Manager of Unit 1 too - with the Link `cfp-2027`, opened once, then deleted. */
const withDeletedLink = async () => {
  const admin = await h.signedInAdmin();
  await admin.post("/api/links", { code: "cfp-2027", name: "Poster", target: TARGET, unitId: 1 });
  await h.client().get("/cfp-2027");
  await admin.delete("/api/links/cfp-2027", { body: { confirmCode: "cfp-2027" } });
  h.advance(MINUTE);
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

const purge = (admin: Browser, confirmCode = "cfp-2027") =>
  admin.delete("/api/admin/links/cfp-2027/purge", { body: { confirmCode } });

describe("the Deleted Links", () => {
  it("are listed for a System Administrator, with who deleted each and its Unit", async () => {
    const admin = await withDeletedLink();
    const listed = await admin.get("/api/admin/deleted-links");
    expect(await listed.json()).toMatchObject({
      links: [
        {
          code: "cfp-2027",
          deletedBy: "admin@example.org",
          name: "Poster",
          target: TARGET,
          unitDissolved: false,
          unitId: 1,
          unitName: "Journal & Press",
          visits: 1
        }
      ]
    });

    const thanh = await member(admin, 1, "thanh@example.org");
    expect((await thanh.get("/api/admin/deleted-links")).status).toBe(403);
    expect((await thanh.post("/api/admin/links/cfp-2027/restore", { unitId: 1 })).status).toBe(403);
    expect((await thanh.delete("/api/admin/links/cfp-2027/purge", { body: { confirmCode: "cfp-2027" } })).status).toBe(
      403
    );
  });
});

describe("restoring a Deleted Link", () => {
  it("brings it back switched off, for its Unit to give a new Target and switch on", async () => {
    const admin = await withDeletedLink();
    const thanh = await member(admin, 1, "thanh@example.org");

    const restored = await admin.post("/api/admin/links/cfp-2027/restore", { unitId: 1 });
    expect(await restored.json()).toMatchObject({ code: "cfp-2027", enabled: false, unitName: "Journal & Press" });
    expect((await h.client().get("/cfp-2027")).status).toBe(404);
    expect(await (await admin.get("/api/admin/deleted-links")).json()).toEqual({ links: [] });

    h.advance(MINUTE);
    await thanh.put("/api/links/cfp-2027/target", { target: NEW_TARGET });
    h.advance(MINUTE);
    await thanh.post("/api/links/cfp-2027/enable");
    expect((await h.client().get("/cfp-2027")).headers.get("location")).toBe(NEW_TARGET);
    // Its Visits are as they were - the one before the deletion - and go on counting.
    expect(await (await thanh.get("/api/links/cfp-2027")).json()).toMatchObject({ visits: 2 });
    const { history } = (await (await thanh.get("/api/links/cfp-2027/history")).json()) as {
      history: { kind: string }[];
    };
    expect(history.map((entry) => entry.kind)).toEqual(["status", "target", "restored", "deleted"]);
  });

  it("gives it to another live Unit when its own was dissolved, recording the move", async () => {
    const admin = await h.signedInAdmin();
    await admin.post("/api/admin/links", { code: "ke-toan", name: "Kế toán", target: TARGET, unitId: 2 });
    await admin.delete("/api/links/ke-toan", { body: { confirmCode: "ke-toan" } });
    h.advance(MINUTE);
    expect((await admin.delete("/api/admin/units/2")).status).toBe(204);
    expect(await (await admin.get("/api/admin/deleted-links")).json()).toMatchObject({
      links: [{ code: "ke-toan", unitDissolved: true }]
    });

    expect((await admin.post("/api/admin/links/ke-toan/restore", { unitId: 2 })).status).toBe(404);
    const restored = await admin.post("/api/admin/links/ke-toan/restore", { unitId: 1 });
    expect(await restored.json()).toMatchObject({ unitId: 1, unitName: "Journal & Press" });
    const found = (await (await admin.get("/api/admin/links/ke-toan")).json()) as { history: { kind: string }[] };
    expect(found.history.map((entry) => entry.kind)).toEqual(["restored", "unit", "deleted"]);
  });

  it("is only for a Link that is deleted", async () => {
    const admin = await h.signedInAdmin();
    await admin.post("/api/links", { code: "cfp-2027", name: "Poster", target: TARGET, unitId: 1 });
    expect(await (await admin.post("/api/admin/links/cfp-2027/restore", { unitId: 1 })).json()).toEqual({
      error: "not-deleted"
    });
    expect((await admin.post("/api/admin/links/khong-co/restore", { unitId: 1 })).status).toBe(404);
  });
});

describe("purging a Deleted Link", () => {
  it("removes it with its history and Visits, and frees its Link Code for the next Link", async () => {
    const admin = await withDeletedLink();
    expect(await (await purge(admin, "cfp-2028")).json()).toEqual({ error: "confirm-code" });

    expect((await purge(admin)).status).toBe(204);
    expect(await (await admin.get("/api/admin/deleted-links")).json()).toEqual({ links: [] });
    expect((await h.client().get("/cfp-2027")).status).toBe(404);

    const thanh = await member(admin, 1, "thanh@example.org");
    const again = await thanh.post("/api/links", {
      code: "cfp-2027",
      name: "Poster 2028",
      target: NEW_TARGET,
      unitId: 1
    });
    expect(await again.json()).toMatchObject({ code: "cfp-2027", target: NEW_TARGET, visits: 0 });
    expect(await (await thanh.get("/api/links/cfp-2027/history")).json()).toEqual({ history: [] });
  });

  it("removes the Link's own logo file", async () => {
    const admin = await h.signedInAdmin();
    await admin.post("/api/links", { code: "cfp-2027", name: "Poster", target: TARGET, unitId: 1 });
    await admin.upload("/api/links/cfp-2027/qr-logo", PNG);
    expect(h.logoFiles.size).toBe(1);
    await admin.delete("/api/links/cfp-2027", { body: { confirmCode: "cfp-2027" } });

    await purge(admin);
    expect(h.logoFiles.size).toBe(0);
  });

  it("never touches a Link that is not deleted", async () => {
    const admin = await h.signedInAdmin();
    await admin.post("/api/links", { code: "cfp-2027", name: "Poster", target: TARGET, unitId: 1 });
    expect(await (await purge(admin)).json()).toEqual({ error: "not-deleted" });
    expect((await h.client().get("/cfp-2027")).headers.get("location")).toBe(TARGET);
  });
});
