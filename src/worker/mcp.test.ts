import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { KEY_CALLS_PER_MINUTE } from "./actor";
import { bearer, FIRST_UNIT, ORGANIZATION, ORIGIN, startHarness } from "./test-harness";

let h: Awaited<ReturnType<typeof startHarness>>;
beforeAll(async () => {
  h = await startHarness();
});
afterAll(() => h.dispose());
beforeEach(() => h.reset());

type RpcAnswer = {
  error?: { code: number; message: string };
  id: number | string | null;
  jsonrpc: "2.0";
  result?: Record<string, unknown>;
};

type ToolAnswer = {
  content: (
    | { text: string; type: "text" }
    | { resource: { mimeType: string; text: string; uri: string }; type: "resource" }
  )[];
  isError?: boolean;
  structuredContent?: Record<string, unknown>;
};

const issueKey = async (unitId = 1, name = "Claude - Unit") => {
  const admin = await h.signedInAdmin();
  const response = await admin.post(`/api/units/${unitId}/keys`, { name });
  const { id, key } = (await response.json()) as { id: number; key: string };
  return { admin, id, key };
};

const rpc = async (key: string, method: string, params?: unknown, id: number | string | null = 1) => {
  const response = await h
    .client()
    .post(
      "/api/mcp",
      { id, jsonrpc: "2.0", method, ...(params === undefined ? {} : { params }) },
      { headers: bearer(key) }
    );
  return { body: (await response.json()) as RpcAnswer, response };
};

const callTool = async (key: string, name: string, args: Record<string, unknown> = {}) => {
  const { body, response } = await rpc(key, "tools/call", { arguments: args, name });
  return { body, response, tool: body.result as ToolAnswer | undefined };
};

const structuredOf = (tool: ToolAnswer | undefined): Record<string, unknown> => tool?.structuredContent ?? {};

const errorPayloadOf = (tool: ToolAnswer | undefined): unknown =>
  JSON.parse(tool?.content[0]?.type === "text" ? tool.content[0].text : "{}");

describe("MCP server at /api/mcp", () => {
  describe("authentication and Streamable HTTP transport", () => {
    it("refuses unauthenticated requests, session cookies and revoked API Keys", async () => {
      const { admin, id, key } = await issueKey();

      // No credentials
      const anonymous = await h.client().post("/api/mcp", { id: 1, jsonrpc: "2.0", method: "ping" });
      expect(anonymous.status).toBe(401);
      expect(anonymous.headers.get("www-authenticate")).toBe("Bearer");

      // Signed-in System Administrator browser session cookie must still be refused
      const session = await admin.post("/api/mcp", { id: 1, jsonrpc: "2.0", method: "ping" });
      expect(session.status).toBe(401);
      expect(await session.json()).toEqual({ error: "not-signed-in" });

      // Revoked API Key is refused at once
      await admin.delete(`/api/units/1/keys/${id}`);
      const revoked = await h
        .client()
        .post("/api/mcp", { id: 1, jsonrpc: "2.0", method: "ping" }, { headers: bearer(key) });
      expect(revoked.status).toBe(401);
    });

    it("answers 405 on GET and DELETE, 202 on notifications and JSON-RPC errors on bad envelopes", async () => {
      const { key } = await issueKey();

      const getRes = await h.client().get("/api/mcp", { headers: bearer(key) });
      expect(getRes.status).toBe(405);
      expect(getRes.headers.get("allow")).toBe("POST");

      const delRes = await h.client().delete("/api/mcp", { headers: bearer(key) });
      expect(delRes.status).toBe(405);
      expect(delRes.headers.get("allow")).toBe("POST");

      // Notification has no id -> 202 Accepted with empty body
      const notify = await h
        .client()
        .post("/api/mcp", { jsonrpc: "2.0", method: "notifications/initialized" }, { headers: bearer(key) });
      expect(notify.status).toBe(202);
      expect(await notify.text()).toBe("");

      // Malformed JSON -> -32700 Parse error
      const malformed = await h.client().post("/api/mcp", undefined, {
        bytes: new TextEncoder().encode("{not-json"),
        headers: { ...bearer(key), "content-type": "application/json" }
      });
      expect(malformed.status).toBe(400);
      expect(((await malformed.json()) as RpcAnswer).error?.code).toBe(-32_700);

      // Invalid JSON-RPC envelope -> -32600 Invalid Request
      const invalid = await h.client().post("/api/mcp", { foo: "bar" }, { headers: bearer(key) });
      expect(invalid.status).toBe(400);
      expect(((await invalid.json()) as RpcAnswer).error?.code).toBe(-32_600);

      // Unknown method -> -32601 Method not found
      const unknown = await rpc(key, "resources/list");
      expect(unknown.response.status).toBe(200);
      expect(unknown.body.error?.code).toBe(-32_601);
    });

    it("enforces the API Key rate limit per minute", async () => {
      const { id, key } = await issueKey();
      const minute = Math.floor(new Date("2027-03-01T03:00:00Z").getTime() / 60_000);
      await h.db
        .prepare("INSERT INTO api_key_usage (api_key_id, minute, count) VALUES (?, ?, ?)")
        .bind(id, minute, KEY_CALLS_PER_MINUTE - 1)
        .run();

      const allowed = await rpc(key, "ping", undefined, 1);
      expect(allowed.response.status).toBe(200);

      const blocked = await h
        .client()
        .post("/api/mcp", { id: 2, jsonrpc: "2.0", method: "ping" }, { headers: bearer(key) });
      expect(blocked.status).toBe(429);
      expect(await blocked.json()).toEqual({ error: "rate-limited" });
      expect(blocked.headers.get("retry-after")).toBe("60");
    });

    it("negotiates protocol version on initialize, answers ping, and lists the 8 tools with annotations", async () => {
      const { key } = await issueKey();

      const init = await rpc(key, "initialize", {
        capabilities: {},
        clientInfo: { name: "test-client", version: "1.0" },
        protocolVersion: "2025-03-26"
      });
      expect(init.response.status).toBe(200);
      expect(init.response.headers.get("mcp-protocol-version")).toBe("2025-03-26");
      expect(init.body.result?.protocolVersion).toBe("2025-03-26");
      expect(init.body.result?.instructions).toContain(ORGANIZATION.name);
      expect(init.body.result?.instructions).toContain(FIRST_UNIT);

      const ping = await rpc(key, "ping");
      expect(ping.body.result).toEqual({});

      const listed = await rpc(key, "tools/list");
      const tools = (listed.body.result?.tools ?? []) as {
        annotations: { destructiveHint: boolean; readOnlyHint: boolean };
        name: string;
      }[];
      expect(tools.map((tool) => tool.name)).toEqual([
        "list_links",
        "get_link",
        "create_link",
        "change_target",
        "disable_link",
        "enable_link",
        "get_link_visits",
        "get_link_qr"
      ]);
      const byName = new Map(tools.map((tool) => [tool.name, tool.annotations]));
      expect(byName.get("list_links")?.readOnlyHint).toBe(true);
      expect(byName.get("get_link")?.readOnlyHint).toBe(true);
      expect(byName.get("get_link_visits")?.readOnlyHint).toBe(true);
      expect(byName.get("get_link_qr")?.readOnlyHint).toBe(true);
      expect(byName.get("change_target")?.destructiveHint).toBe(true);
      expect(byName.get("disable_link")?.destructiveHint).toBe(true);
      expect(byName.get("create_link")?.readOnlyHint).toBe(false);

      const unknownTool = await callTool(key, "delete_link", { code: "abc" });
      expect(unknownTool.body.error?.code).toBe(-32_602);
    });
  });

  describe("Link tools and security boundaries", () => {
    it("lists and filters only the key's own Unit Links, and reads one Link case-insensitively", async () => {
      const { admin, key } = await issueKey(1);
      const groupRes = await admin.post("/api/units/1/groups", { name: "Events" });
      const { id: groupId } = (await groupRes.json()) as { id: number };

      await admin.post("/api/links", {
        code: "conf-2027",
        groupId,
        name: "Conference Poster",
        note: "A3 hallway",
        target: "https://example.org/conf",
        unitId: 1
      });
      await admin.post("/api/links", {
        code: "handbook",
        name: "Student Handbook",
        target: "https://example.org/handbook",
        unitId: 1
      });
      await admin.post("/api/links/handbook/disable", {});
      await admin.post("/api/links/handbook/archive", {});
      // Another Unit's Link must never appear or be readable
      await admin.post("/api/links", {
        code: "budget-2027",
        name: "Accounting Budget",
        target: "https://example.org/budget",
        unitId: 2
      });

      const all = await callTool(key, "list_links");
      expect(all.tool?.isError).toBeUndefined();
      expect(all.tool?.structuredContent?.total).toBe(2);

      const byQuery = await callTool(key, "list_links", { query: "hallway" });
      expect(((structuredOf(byQuery.tool).links ?? []) as { code: string }[]).map((l) => l.code)).toEqual([
        "conf-2027"
      ]);

      const byDisabled = await callTool(key, "list_links", { archived: true, enabled: false });
      expect(((structuredOf(byDisabled.tool).links ?? []) as { code: string }[]).map((l) => l.code)).toEqual([
        "handbook"
      ]);

      const byGroup = await callTool(key, "list_links", { groupId });
      expect(((structuredOf(byGroup.tool).links ?? []) as { code: string }[]).map((l) => l.code)).toEqual([
        "conf-2027"
      ]);

      const ungrouped = await callTool(key, "list_links", { groupId: null });
      expect(((structuredOf(ungrouped.tool).links ?? []) as { code: string }[]).map((l) => l.code)).toEqual([
        "handbook"
      ]);

      const paged = await callTool(key, "list_links", { limit: 1, offset: 1 });
      expect(structuredOf(paged.tool).total).toBe(2);
      expect(structuredOf(paged.tool).returned).toBe(1);

      const single = await callTool(key, "get_link", { code: "CONF-2027" });
      expect(structuredOf(single.tool).code).toBe("conf-2027");
      expect(structuredOf(single.tool).url).toBe(`${ORIGIN}/conf-2027`);

      const otherUnit = await callTool(key, "get_link", { code: "budget-2027" });
      expect(otherUnit.tool?.isError).toBe(true);
      expect(errorPayloadOf(otherUnit.tool)).toEqual({ error: "forbidden" });

      const missing = await callTool(key, "get_link", { code: "does-not-exist" });
      expect(missing.tool?.isError).toBe(true);
      expect(errorPayloadOf(missing.tool)).toEqual({ error: "unknown-link" });
    });

    it("creates Links with Safety Check, Redirect Type, Path Forwarding, and refuses duplicates or unsafe Targets", async () => {
      const { admin, key } = await issueKey(1, "MCP Agent");
      h.unsafe.add("https://evil.example/phish");

      const created = await callTool(key, "create_link", {
        code: "docs-hub",
        name: "Docs Hub",
        pathForwarding: true,
        redirectType: 301,
        target: "https://example.org/docs"
      });
      expect(created.tool?.isError).toBeUndefined();
      expect(created.tool?.structuredContent?.code).toBe("docs-hub");
      expect(created.tool?.structuredContent?.redirectType).toBe(301);
      expect(created.tool?.structuredContent?.pathForwarding).toBe(true);

      // Generated 6-char code when omitted
      const generated = await callTool(key, "create_link", {
        name: "Auto code",
        target: "https://example.org/auto"
      });
      expect(String(structuredOf(generated.tool).code ?? "").length).toBe(6);

      // Duplicate code refused
      const duplicate = await callTool(key, "create_link", {
        code: "docs-hub",
        name: "Dup",
        target: "https://example.org/other"
      });
      expect(duplicate.tool?.isError).toBe(true);
      expect(JSON.parse(duplicate.tool?.content[0]?.type === "text" ? duplicate.tool.content[0].text : "{}")).toEqual({
        error: "code-taken"
      });

      // Unsafe Target always refused for API Keys (even if saveUnsafe is sneaked in)
      const unsafe = await callTool(key, "create_link", {
        name: "Phish",
        saveUnsafe: true,
        target: "https://evil.example/phish"
      });
      expect(unsafe.tool?.isError).toBe(true);
      expect(JSON.parse(unsafe.tool?.content[0]?.type === "text" ? unsafe.tool.content[0].text : "{}")).toEqual({
        error: "bad-target",
        problem: "unsafe"
      });

      // Reserved Code refused
      await admin.post("/api/admin/reserved-codes", { code: "admissions", note: "Reserved" });
      const reserved = await callTool(key, "create_link", {
        code: "admissions",
        name: "Admissions",
        target: "https://example.org/admissions"
      });
      expect(reserved.tool?.isError).toBe(true);
      expect(JSON.parse(reserved.tool?.content[0]?.type === "text" ? reserved.tool.content[0].text : "{}")).toEqual({
        error: "bad-code",
        problem: "reserved"
      });
    });

    it("requires expectedTarget on change_target, detects stale targets, logs history under the API Key, and enforces Safety Check", async () => {
      const { admin, key } = await issueKey(1, "MCP Bot");
      await admin.post("/api/links", {
        code: "poster-2027",
        name: "Poster",
        target: "https://example.org/v1",
        unitId: 1
      });
      await admin.put("/api/links/poster-2027/preview", { description: "Old", title: "Old Title" });

      // Missing expectedTarget -> JSON-RPC -32602
      const missingExpected = await callTool(key, "change_target", {
        code: "poster-2027",
        target: "https://example.org/v2"
      });
      expect(missingExpected.body.error?.code).toBe(-32_602);

      // Stale expectedTarget -> tool error with current target
      const stale = await callTool(key, "change_target", {
        code: "poster-2027",
        expectedTarget: "https://example.org/wrong",
        target: "https://example.org/v2"
      });
      expect(stale.tool?.isError).toBe(true);
      expect(JSON.parse(stale.tool?.content[0]?.type === "text" ? stale.tool.content[0].text : "{}")).toEqual({
        error: "target-changed",
        target: "https://example.org/v1"
      });

      // Unsafe Target refused
      h.unsafe.add("https://evil.example/bad");
      const unsafe = await callTool(key, "change_target", {
        code: "poster-2027",
        expectedTarget: "https://example.org/v1",
        target: "https://evil.example/bad"
      });
      expect(unsafe.tool?.isError).toBe(true);
      expect(JSON.parse(unsafe.tool?.content[0]?.type === "text" ? unsafe.tool.content[0].text : "{}")).toEqual({
        error: "bad-target",
        problem: "unsafe"
      });

      // Matching expectedTarget succeeds and resets preview when asked
      const changed = await callTool(key, "change_target", {
        code: "poster-2027",
        expectedTarget: "https://example.org/v1",
        resetPreview: true,
        target: "https://example.org/v2"
      });
      expect(changed.tool?.isError).toBeUndefined();
      expect(changed.tool?.structuredContent?.target).toBe("https://example.org/v2");
      expect(changed.tool?.structuredContent?.preview).toEqual({ description: "", image: "", title: "" });

      // History records the change under the API Key
      const historyRes = await admin.get("/api/links/poster-2027/history");
      const { history } = (await historyRes.json()) as {
        history: { by: { kind: string; name: string }; kind: string; newTarget?: string; oldTarget?: string }[];
      };
      expect(history[0]).toMatchObject({
        by: { kind: "key", name: "MCP Bot" },
        kind: "target",
        newTarget: "https://example.org/v2",
        oldTarget: "https://example.org/v1"
      });
    });

    it("disables and enables Links, respecting disabled-by-system", async () => {
      const { admin, key } = await issueKey(1, "Ops MCP");
      await admin.post("/api/links", {
        code: "flyer",
        name: "Flyer",
        target: "https://example.org/flyer",
        unitId: 1
      });

      const disabled = await callTool(key, "disable_link", { code: "flyer" });
      expect(disabled.tool?.structuredContent?.enabled).toBe(false);

      const enabled = await callTool(key, "enable_link", { code: "flyer" });
      expect(enabled.tool?.structuredContent?.enabled).toBe(true);

      // System Administrator disables it -> API Key cannot re-enable
      await admin.post("/api/links/flyer/disable", {});
      const blocked = await callTool(key, "enable_link", { code: "flyer" });
      expect(blocked.tool?.isError).toBe(true);
      expect(JSON.parse(blocked.tool?.content[0]?.type === "text" ? blocked.tool.content[0].text : "{}")).toEqual({
        error: "disabled-by-system"
      });
    });

    it("reads Visits with days comparison and split series, and renders QR as an embedded SVG resource", async () => {
      const { admin, key } = await issueKey(1);
      await admin.post("/api/links", {
        code: "brochure",
        name: "Brochure",
        target: "https://example.org/brochure",
        unitId: 1
      });

      // Trigger two Visits from different countries
      await h.client().get("/brochure", { headers: { "cf-ipcountry": "VN", referer: "https://news.example/post" } });
      await h.client().get("/brochure", { headers: { "cf-ipcountry": "US" } });

      const visits = await callTool(key, "get_link_visits", { by: "country", code: "brochure", days: 7 });
      expect(visits.tool?.isError).toBeUndefined();
      expect(structuredOf(visits.tool).total).toBe(2);
      expect(structuredOf(visits.tool).previous).toBeTruthy();
      expect(((structuredOf(visits.tool).series ?? []) as unknown[]).length).toBe(2);

      // Render QR with style
      const qr = await callTool(key, "get_link_qr", { code: "brochure", style: "blue-on-light" });
      expect(qr.tool?.isError).toBeUndefined();
      expect(qr.tool?.content).toHaveLength(2);
      const meta = JSON.parse(qr.tool?.content[0]?.type === "text" ? qr.tool.content[0].text : "{}") as {
        bytes: number;
        code: string;
        filename: string;
        qrApiUrl: string;
        style: string;
        url: string;
      };
      expect(meta).toMatchObject({
        code: "brochure",
        filename: "qr-brochure-blue-on-light.svg",
        qrApiUrl: `${ORIGIN}/api/links/brochure/qr?style=blue-on-light`,
        style: "blue-on-light",
        url: `${ORIGIN}/brochure`
      });
      expect(meta.bytes).toBeGreaterThan(100);

      const resourceBlock = qr.tool?.content[1];
      expect(resourceBlock?.type).toBe("resource");
      if (resourceBlock?.type === "resource") {
        expect(resourceBlock.resource.mimeType).toBe("image/svg+xml");
        expect(resourceBlock.resource.uri).toBe("linkstead://links/brochure/qr?style=blue-on-light");
        expect(resourceBlock.resource.text).toContain("<svg");
        expect(resourceBlock.resource.text).not.toContain("example.org/brochure");
      }

      // Invalid style refused
      const badStyle = await callTool(key, "get_link_qr", { code: "brochure", style: "neon-pink" });
      expect(badStyle.tool?.isError).toBe(true);
      expect(JSON.parse(badStyle.tool?.content[0]?.type === "text" ? badStyle.tool.content[0].text : "{}")).toEqual({
        error: "bad-style"
      });
    });
  });
});
