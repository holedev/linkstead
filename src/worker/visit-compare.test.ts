import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { bearer, startHarness } from "./test-harness";

let h: Awaited<ReturnType<typeof startHarness>>;
beforeAll(async () => {
  h = await startHarness();
});
afterAll(() => h.dispose());
beforeEach(() => h.reset());

const TARGET = "https://journalofscience.example.org/cfp";
const DAY_MS = 24 * 60 * 60 * 1000;

type Browser = Awaited<ReturnType<typeof h.signedInAdmin>>;

const link = (admin: Browser, code: string, name = code) =>
  admin.post("/api/links", { code, name, target: TARGET, unitId: 1 });

const open = async (code: string, times: number, headers: Record<string, string> = {}) => {
  for (let index = 0; index < times; index += 1) {
    await h.client().get(`/${code}`, { headers });
  }
};

describe("comparing Visits", () => {
  it("gives the stretch before the one looked at, as many days long", async () => {
    const admin = await h.signedInAdmin();
    await link(admin, "cfp-2027");
    await open("cfp-2027", 3);
    h.advance(7 * DAY_MS);
    await open("cfp-2027", 2);
    await admin.login("admin@example.org", "mat-khau-quan-tri");

    expect(await (await admin.get("/api/units/1/visits?days=7")).json()).toMatchObject({
      by: null,
      previous: { days: [{ count: 3, day: "2027-03-01" }], since: "2027-02-23", total: 3, until: "2027-03-01" },
      series: [],
      since: "2027-03-02",
      today: "2027-03-08",
      total: 2
    });
    expect(await (await admin.get("/api/units/1/visits")).json()).toMatchObject({
      previous: null,
      since: null,
      total: 5
    });
  });

  it("splits the days by Link: the five most opened, and the rest as one", async () => {
    const admin = await h.signedInAdmin();
    const codes = ["mot", "hai", "ba", "bon", "nam", "sau", "bay"];
    for (const code of codes) {
      await link(admin, `link-${code}`, `Link ${code}`);
    }
    // Counted straight into D1, as many as opening each Link 7, 6, ... 1 times would.
    const rows = codes.map((_, index) => `(${index + 1}, '2027-03-01', ${codes.length - index})`).join(", ");
    await h.db.prepare(`INSERT INTO daily_visits (link_id, day, count) VALUES ${rows}`).run();

    const { series } = (await (await admin.get("/api/units/1/visits?days=30&by=link")).json()) as {
      series: { key: string; label: string; other: boolean; days: object[] }[];
    };
    expect(series.map(({ key, label, other }) => ({ key, label, other }))).toEqual([
      { key: "link-mot", label: "Link mot", other: false },
      { key: "link-hai", label: "Link hai", other: false },
      { key: "link-ba", label: "Link ba", other: false },
      { key: "link-bon", label: "Link bon", other: false },
      { key: "link-nam", label: "Link nam", other: false },
      { key: "", label: "", other: true }
    ]);
    expect(series[0]?.days).toEqual([{ count: 7, day: "2027-03-01" }]);
    expect(series.at(-1)?.days).toEqual([{ count: 3, day: "2027-03-01" }]);
  });

  it("splits by Group, the Links in none together, and by where they came from", async () => {
    const admin = await h.signedInAdmin();
    const group = (await (await admin.post("/api/units/1/groups", { name: "Hội thảo" })).json()) as { id: number };
    await link(admin, "cfp-2027");
    await link(admin, "so-3");
    await admin.put("/api/links/cfp-2027/group", { groupId: group.id });
    await open("cfp-2027", 2, { "cf-ipcountry": "VN" });
    await open("so-3", 1, { "cf-ipcountry": "JP" });

    const byGroup = (await (await admin.get("/api/units/1/visits?days=7&by=group")).json()) as { series: object[] };
    expect(byGroup.series).toEqual([
      { days: [{ count: 2, day: "2027-03-01" }], key: String(group.id), label: "Hội thảo", other: false },
      { days: [{ count: 1, day: "2027-03-01" }], key: "", label: "", other: false }
    ]);
    const byCountry = (await (await admin.get("/api/units/1/visits?days=7&by=country")).json()) as {
      series: { key: string }[];
    };
    expect(byCountry.series.map(({ key }) => key)).toEqual(["VN", "JP"]);
    expect(await (await admin.get("/api/units/1/visits?days=7&by=anything")).json()).toMatchObject({
      by: null,
      series: []
    });
  });

  it("works for one Link too, by source only, for its Member and its Unit's API Key", async () => {
    const admin = await h.signedInAdmin();
    await link(admin, "cfp-2027");
    await open("cfp-2027", 2, { "cf-ipcountry": "VN" });
    h.advance(7 * DAY_MS);
    await open("cfp-2027", 1, { "cf-ipcountry": "JP" });
    await admin.login("admin@example.org", "mat-khau-quan-tri");

    expect(await (await admin.get("/api/links/cfp-2027/visits?days=7&by=country")).json()).toMatchObject({
      by: "country",
      countries: [{ count: 1, value: "JP" }],
      days: [{ count: 1, day: "2027-03-08" }],
      previous: { since: "2027-02-23", total: 2, until: "2027-03-01" },
      series: [{ key: "JP", other: false }],
      total: 1
    });
    expect(await (await admin.get("/api/links/cfp-2027/visits?days=7&by=link")).json()).toMatchObject({
      by: null,
      series: []
    });
    // Without a stretch it reads as it always has: every day.
    expect(await (await admin.get("/api/links/cfp-2027/visits")).json()).toMatchObject({ previous: null, total: 3 });

    const { key } = (await (await admin.post("/api/units/1/keys", { name: "CRM" })).json()) as { key: string };
    const byKey = await h.client().get("/api/links/cfp-2027/visits?days=7", { headers: bearer(key) });
    expect(await byKey.json()).toMatchObject({ previous: { total: 2 }, total: 1 });
  });
});
