import type { Hono } from "hono";
import { isWellFormedCode, normalizeCode } from "../domain/link-code";
import { DEFAULT_QR_STYLE, QR_STYLES } from "../domain/qr-style";
import type { Actor, AppContext, AppDeps, AppEnv } from "./context";
import {
  changeTargetOutcome,
  createLinkOutcome,
  disableLinkOutcome,
  enableLinkOutcome,
  linkView,
  linkVisitsOutcome,
  type OpFailure,
  present,
  type Reach
} from "./routes/links";
import { renderLinkQr } from "./routes/qr";
import type { Store } from "./store";

/**
 * Stateless Model Context Protocol (MCP) server over Streamable HTTP at `/api/mcp` (ADR-0014).
 *
 * Authenticates exclusively with a Unit's API Key (`Authorization: Bearer lsk_...`), exposes only
 * the API Key's six operations (with filtering on `list_links` and `get_link` over the same data),
 * and requires `expectedTarget` on `change_target` so an agent never overwrites a printed Link's
 * Target blindly. Zero dependencies beyond Web Standards so the Worker stays portable (ADR-0001).
 */

const SUPPORTED_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26"] as const;
const DEFAULT_VERSION = "2025-06-18";
const DEFAULT_LIST_LIMIT = 50;
const MAX_LIST_LIMIT = 200;

const JSON_RPC_PARSE_ERROR = -32_700;
const JSON_RPC_INVALID_REQUEST = -32_600;
const JSON_RPC_METHOD_NOT_FOUND = -32_601;
const JSON_RPC_INVALID_PARAMS = -32_602;

type JsonRpcId = string | number | null;
type KeyActor = Extract<Actor, { kind: "key" }>;
type PlainObject = Record<string, unknown>;

type ToolResult = {
  content: (
    | { text: string; type: "text" }
    | { resource: { mimeType: string; text: string; uri: string }; type: "resource" }
  )[];
  isError?: boolean;
  structuredContent?: Record<string, unknown>;
};

const isPlainObject = (value: unknown): value is PlainObject =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const isJsonRpcId = (value: unknown): value is JsonRpcId =>
  value === null || typeof value === "string" || typeof value === "number";

const jsonRpcResult = (id: JsonRpcId, result: unknown) => ({ id, jsonrpc: "2.0" as const, result });

const jsonRpcError = (id: JsonRpcId, code: number, message: string) => ({
  error: { code, message },
  id,
  jsonrpc: "2.0" as const
});

const toolSuccess = (data: Record<string, unknown>): ToolResult => ({
  content: [{ text: JSON.stringify(data, null, 2), type: "text" }],
  structuredContent: data
});

const toolError = (body: Record<string, unknown>): ToolResult => ({
  content: [{ text: JSON.stringify(body, null, 2), type: "text" }],
  isError: true
});

const TOOLS = [
  {
    annotations: {
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
      readOnlyHint: true,
      title: "List Unit Links"
    },
    description:
      "List Links belonging to this API Key's Unit, newest first. Filter by query, enabled, archived or groupId, and paginate with limit/offset.",
    inputSchema: {
      additionalProperties: false,
      properties: {
        archived: { description: "Filter by whether the Link is archived.", type: "boolean" },
        enabled: { description: "Filter by whether the Link is switched on.", type: "boolean" },
        groupId: {
          description: "Filter by Group id, or null for Links in no Group.",
          type: ["integer", "null"]
        },
        limit: {
          default: DEFAULT_LIST_LIMIT,
          description: `Maximum Links to return (1 to ${MAX_LIST_LIMIT}).`,
          maximum: MAX_LIST_LIMIT,
          minimum: 1,
          type: "integer"
        },
        offset: {
          default: 0,
          description: "Number of matching Links to skip.",
          minimum: 0,
          type: "integer"
        },
        query: {
          description: "Case-insensitive substring matched against Link Code, Link Name, note or Target.",
          type: "string"
        }
      },
      type: "object"
    },
    name: "list_links"
  },
  {
    annotations: {
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
      readOnlyHint: true,
      title: "Get Link"
    },
    description: "Read one Link belonging to this API Key's Unit by its Link Code (matched case-insensitively).",
    inputSchema: {
      additionalProperties: false,
      properties: {
        code: { description: "The Link Code, e.g. conference-2027.", type: "string" }
      },
      required: ["code"],
      type: "object"
    },
    name: "get_link"
  },
  {
    annotations: {
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
      readOnlyHint: false,
      title: "Create Link"
    },
    description:
      "Create a permanent Link in this API Key's Unit. A Link Code is permanent once created and cannot be deleted with an API Key - only create a Link when the user intends to keep it. Leave code out to generate a 6-character code. Targets listed as unsafe by the Safety Check are always refused.",
    inputSchema: {
      additionalProperties: false,
      properties: {
        code: {
          description: "Optional Link Code: lowercase unaccented letters, digits and hyphens, 3 to 50 characters.",
          type: "string"
        },
        groupId: {
          description: "Optional Group id of this Unit to sort the Link into.",
          type: ["integer", "null"]
        },
        name: {
          description: "The Link Name: what the Link is for (up to 200 characters).",
          maxLength: 200,
          type: "string"
        },
        note: { description: "Optional note (up to 1000 characters).", maxLength: 1000, type: "string" },
        pathForwarding: {
          default: false,
          description:
            "Carry any Trailing Path and visitor query onto the Target (/code/x reaches <Target>/x). Off by default; only people can change it afterwards.",
          type: "boolean"
        },
        redirectType: {
          default: 302,
          description:
            "HTTP redirect status (302 default; 301/308 permanent, 302/307 temporary; always sent with Cache-Control: no-store). Only people can change it afterwards.",
          enum: [301, 302, 307, 308],
          type: "integer"
        },
        target: {
          description: "The https Target URL visitors are sent to.",
          format: "uri",
          type: "string"
        }
      },
      required: ["name", "target"],
      type: "object"
    },
    name: "create_link"
  },
  {
    annotations: {
      destructiveHint: true,
      idempotentHint: false,
      openWorldHint: false,
      readOnlyHint: false,
      title: "Change Link Target"
    },
    description:
      "Change a Link's Target immediately. Always read the Link first and pass its exact current Target in expectedTarget so a printed Link is never overwritten blindly or after a concurrent edit. Targets listed as unsafe by the Safety Check are always refused.",
    inputSchema: {
      additionalProperties: false,
      properties: {
        code: { description: "The Link Code to update.", type: "string" },
        expectedTarget: {
          description: "The Link's exact current Target as last read. Required to prevent blind overwrites.",
          format: "uri",
          type: "string"
        },
        resetPreview: {
          default: false,
          description: "True to clear any hand-set share preview so pasted Links use the new Target's own preview.",
          type: "boolean"
        },
        target: {
          description: "The new https Target URL.",
          format: "uri",
          type: "string"
        }
      },
      required: ["code", "expectedTarget", "target"],
      type: "object"
    },
    name: "change_target"
  },
  {
    annotations: {
      destructiveHint: true,
      idempotentHint: true,
      openWorldHint: false,
      readOnlyHint: false,
      title: "Disable Link"
    },
    description:
      "Switch a Link off so visitors see the Organization's Disabled Link notice instead of the Target. The Link Code stays taken.",
    inputSchema: {
      additionalProperties: false,
      properties: {
        code: { description: "The Link Code to switch off.", type: "string" }
      },
      required: ["code"],
      type: "object"
    },
    name: "disable_link"
  },
  {
    annotations: {
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
      readOnlyHint: false,
      title: "Enable Link"
    },
    description:
      "Switch a Disabled Link back on. Refused if a System Administrator switched it off (only a System Administrator can switch those back on).",
    inputSchema: {
      additionalProperties: false,
      properties: {
        code: { description: "The Link Code to switch back on.", type: "string" }
      },
      required: ["code"],
      type: "object"
    },
    name: "enable_link"
  },
  {
    annotations: {
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
      readOnlyHint: true,
      title: "Get Link Visits"
    },
    description:
      "Read estimated Visits for one Link by day (in the Organization's time zone), country, referring site, device and browser. Pass days for a comparison stretch and by to split the days by source.",
    inputSchema: {
      additionalProperties: false,
      properties: {
        by: {
          description: "Split the daily counts by one source (top 5 plus other).",
          enum: ["country", "referrer", "device", "browser"],
          type: "string"
        },
        code: { description: "The Link Code.", type: "string" },
        days: {
          description: "Last 7, 30, 90 or 365 days (including today) with the preceding stretch for comparison.",
          enum: [7, 30, 90, 365],
          type: "integer"
        }
      },
      required: ["code"],
      type: "object"
    },
    name: "get_link_visits"
  },
  {
    annotations: {
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
      readOnlyHint: true,
      title: "Get Link QR"
    },
    description:
      "Render a Link's QR as a self-contained SVG (always encoding the Link's address, never its Target, with the Link's stored shape and logo). Call only when the user wants the SVG picture, as an embedded logo can make the SVG large.",
    inputSchema: {
      additionalProperties: false,
      properties: {
        code: { description: "The Link Code.", type: "string" },
        style: {
          default: DEFAULT_QR_STYLE,
          description: "One of the fixed high-contrast looks.",
          enum: Object.keys(QR_STYLES),
          type: "string"
        }
      },
      required: ["code"],
      type: "object"
    },
    name: "get_link_qr"
  }
] as const;

const requireString = (args: PlainObject, key: string): string | null => {
  const value = args[key];
  return typeof value === "string" && value.trim() !== "" ? value : null;
};

const optionalString = (args: PlainObject, key: string): string | undefined | null => {
  const value = args[key];
  if (value === undefined) {
    return undefined;
  }
  return typeof value === "string" ? value : null;
};

const optionalBoolean = (args: PlainObject, key: string): boolean | undefined | null => {
  const value = args[key];
  if (value === undefined) {
    return undefined;
  }
  return typeof value === "boolean" ? value : null;
};

const optionalInt = (args: PlainObject, key: string, min: number, max: number): number | undefined | null => {
  const value = args[key];
  if (value === undefined) {
    return undefined;
  }
  return typeof value === "number" && Number.isInteger(value) && value >= min && value <= max ? value : null;
};

const reachKeyLink = async (
  store: Store,
  actor: KeyActor,
  rawCode: string
): Promise<{ ok: true; value: Reach } | OpFailure> => {
  const code = normalizeCode(rawCode);
  const link = isWellFormedCode(code) ? await store.findLink(code) : null;
  if (!link || link.deletedAt) {
    return { body: { error: "unknown-link" }, ok: false, status: 404 };
  }
  if (link.unitId !== actor.unitId) {
    return { body: { error: "forbidden" }, ok: false, status: 403 };
  }
  return {
    ok: true,
    value: { asSystem: false, by: { accountId: null, apiKeyId: actor.apiKeyId }, link }
  };
};

type ToolDispatch = { kind: "result"; result: ToolResult } | { kind: "invalid-params"; message: string };

type ToolContext = { actor: KeyActor; c: AppContext; deps: AppDeps; url: URL };
type ToolHandler = (ctx: ToolContext, args: PlainObject) => Promise<ToolDispatch>;

const invalidParams = (message: string): ToolDispatch => ({ kind: "invalid-params", message });
const okDispatch = (result: ToolResult): ToolDispatch => ({ kind: "result", result });

const matchesLinkFilter = (
  link: Awaited<ReturnType<Store["listLinksByUnit"]>>[number],
  filter: { archived?: boolean; enabled?: boolean; groupId?: number | null; hasGroup: boolean; needle: string }
): boolean => {
  if (filter.enabled !== undefined && link.enabled !== filter.enabled) {
    return false;
  }
  if (filter.archived !== undefined && (link.archivedAt !== null) !== filter.archived) {
    return false;
  }
  if (filter.hasGroup && link.groupId !== filter.groupId) {
    return false;
  }
  if (!filter.needle) {
    return true;
  }
  return `${link.code}\n${link.name}\n${link.note}\n${link.target}`.toLowerCase().includes(filter.needle);
};

const handleListLinks: ToolHandler = async ({ actor, c, deps }, args) => {
  const query = optionalString(args, "query");
  const enabled = optionalBoolean(args, "enabled");
  const archived = optionalBoolean(args, "archived");
  const limit = optionalInt(args, "limit", 1, MAX_LIST_LIMIT);
  const offset = optionalInt(args, "offset", 0, Number.MAX_SAFE_INTEGER);
  const rawGroup = args.groupId;
  const groupValid =
    rawGroup === undefined || rawGroup === null || (typeof rawGroup === "number" && Number.isInteger(rawGroup));
  if (query === null || enabled === null || archived === null || limit === null || offset === null || !groupValid) {
    return invalidParams("Invalid filter or pagination arguments for list_links.");
  }
  const shown = await linkView(c, deps.store, deps.checkSafety);
  const needle = query?.trim().toLowerCase() ?? "";
  const all = await deps.store.listLinksByUnit(actor.unitId);
  const matched = all.filter((link) =>
    matchesLinkFilter(link, {
      archived,
      enabled,
      groupId: rawGroup === undefined ? undefined : (rawGroup as number | null),
      hasGroup: rawGroup !== undefined,
      needle
    })
  );
  const start = offset ?? 0;
  const take = limit ?? DEFAULT_LIST_LIMIT;
  const page = matched.slice(start, start + take).map((link) => present(link, shown));
  return okDispatch(toolSuccess({ links: page, offset: start, returned: page.length, total: matched.length }));
};

const handleGetLink: ToolHandler = async ({ actor, c, deps }, args) => {
  const code = requireString(args, "code");
  if (!code) {
    return invalidParams("code must be a non-empty string.");
  }
  const reach = await reachKeyLink(deps.store, actor, code);
  if (!reach.ok) {
    return okDispatch(toolError(reach.body));
  }
  return okDispatch(toolSuccess(present(reach.value.link, await linkView(c, deps.store, deps.checkSafety))));
};

const handleCreateLink: ToolHandler = async ({ actor, deps, url }, args) => {
  const linkName = requireString(args, "name");
  const target = requireString(args, "target");
  if (!(linkName && target)) {
    return invalidParams("name and target must be non-empty strings.");
  }
  const creator = { accountId: null, apiKeyId: actor.apiKeyId, unitId: actor.unitId };
  const outcome = await createLinkOutcome(deps, creator, url, args);
  return okDispatch(outcome.ok ? toolSuccess(outcome.value) : toolError(outcome.body));
};

const handleChangeTarget: ToolHandler = async ({ actor, deps, url }, args) => {
  const code = requireString(args, "code");
  const expectedTarget = requireString(args, "expectedTarget");
  const target = requireString(args, "target");
  const resetPreview = optionalBoolean(args, "resetPreview");
  if (!(code && expectedTarget && target) || resetPreview === null) {
    return invalidParams("code, expectedTarget and target must be non-empty strings.");
  }
  const reach = await reachKeyLink(deps.store, actor, code);
  if (!reach.ok) {
    return okDispatch(toolError(reach.body));
  }
  const outcome = await changeTargetOutcome(
    deps,
    reach.value,
    url,
    { expectedTarget, resetPreview, target },
    { requireExpected: true }
  );
  return okDispatch(outcome.ok ? toolSuccess(outcome.value) : toolError(outcome.body));
};

const handleDisableLink: ToolHandler = async ({ actor, deps, url }, args) => {
  const code = requireString(args, "code");
  if (!code) {
    return invalidParams("code must be a non-empty string.");
  }
  const reach = await reachKeyLink(deps.store, actor, code);
  if (!reach.ok) {
    return okDispatch(toolError(reach.body));
  }
  return okDispatch(toolSuccess(await disableLinkOutcome(deps, reach.value, url.origin)));
};

const handleEnableLink: ToolHandler = async ({ actor, deps, url }, args) => {
  const code = requireString(args, "code");
  if (!code) {
    return invalidParams("code must be a non-empty string.");
  }
  const reach = await reachKeyLink(deps.store, actor, code);
  if (!reach.ok) {
    return okDispatch(toolError(reach.body));
  }
  const outcome = await enableLinkOutcome(deps, reach.value, url.origin);
  return okDispatch(outcome.ok ? toolSuccess(outcome.value) : toolError(outcome.body));
};

const handleGetLinkVisits: ToolHandler = async ({ actor, deps }, args) => {
  const code = requireString(args, "code");
  const by = optionalString(args, "by");
  const rawDays = args.days;
  const daysValid = rawDays === undefined || (typeof rawDays === "number" && Number.isInteger(rawDays));
  if (!code || by === null || !daysValid) {
    return invalidParams("code must be a non-empty string; days must be an integer and by a string if given.");
  }
  const reach = await reachKeyLink(deps.store, actor, code);
  if (!reach.ok) {
    return okDispatch(toolError(reach.body));
  }
  const visits = await linkVisitsOutcome(deps, reach.value.link.id, {
    by,
    days: rawDays === undefined ? undefined : String(rawDays)
  });
  return okDispatch(toolSuccess(visits));
};

const handleGetLinkQr: ToolHandler = async ({ actor, deps, url }, args) => {
  const code = requireString(args, "code");
  const style = optionalString(args, "style");
  if (!code || style === null) {
    return invalidParams("code must be a non-empty string; style must be a string if given.");
  }
  const reach = await reachKeyLink(deps.store, actor, code);
  if (!reach.ok) {
    return okDispatch(toolError(reach.body));
  }
  const rendered = await renderLinkQr(deps, reach.value.link, url.origin, style);
  if (!rendered.ok) {
    return okDispatch(toolError(rendered.body));
  }
  const linkCode = reach.value.link.code;
  const styleQuery = rendered.style === DEFAULT_QR_STYLE ? "" : `?style=${rendered.style}`;
  const meta = {
    bytes: new TextEncoder().encode(rendered.svg).byteLength,
    code: linkCode,
    filename: rendered.filename,
    qrApiUrl: `${url.origin}/api/links/${linkCode}/qr${styleQuery}`,
    style: rendered.style,
    url: `${url.origin}/${linkCode}`
  };
  return okDispatch({
    content: [
      { text: JSON.stringify(meta, null, 2), type: "text" },
      {
        resource: {
          mimeType: "image/svg+xml",
          text: rendered.svg,
          uri: `linkstead://links/${linkCode}/qr?style=${rendered.style}`
        },
        type: "resource"
      }
    ]
  });
};

const TOOL_HANDLERS: Record<string, ToolHandler> = {
  change_target: handleChangeTarget,
  create_link: handleCreateLink,
  disable_link: handleDisableLink,
  enable_link: handleEnableLink,
  get_link: handleGetLink,
  get_link_qr: handleGetLinkQr,
  get_link_visits: handleGetLinkVisits,
  list_links: handleListLinks
};

const negotiateVersion = (requested: unknown): string =>
  typeof requested === "string" && (SUPPORTED_VERSIONS as readonly string[]).includes(requested)
    ? requested
    : DEFAULT_VERSION;

const handleInitialize = async (c: AppContext, deps: AppDeps, actor: KeyActor, id: JsonRpcId, params: unknown) => {
  const version = negotiateVersion(isPlainObject(params) ? params.protocolVersion : undefined);
  c.header("MCP-Protocol-Version", version);
  const [organization, unit] = await Promise.all([deps.store.getOrganization(), deps.store.findUnit(actor.unitId)]);
  const unitLabel = unit ? `Unit "${unit.name}"` : `Unit #${actor.unitId}`;
  const instructions = [
    `You are connected to ${organization.name}'s linkstead server, scoped to ${unitLabel} only.`,
    "A Link Code is permanent once created and cannot be deleted through an API Key.",
    "Before calling change_target, always read the Link first and pass its exact current Target as expectedTarget."
  ].join(" ");
  return c.json(
    jsonRpcResult(id, {
      capabilities: { tools: { listChanged: false } },
      instructions,
      protocolVersion: version,
      serverInfo: { name: "linkstead", version: "1" }
    })
  );
};

const handleToolsCall = async (c: AppContext, deps: AppDeps, actor: KeyActor, id: JsonRpcId, params: unknown) => {
  if (!isPlainObject(params) || typeof params.name !== "string") {
    return c.json(jsonRpcError(id, JSON_RPC_INVALID_PARAMS, "Missing tool name."));
  }
  const args = params.arguments === undefined ? {} : params.arguments;
  if (!isPlainObject(args)) {
    return c.json(jsonRpcError(id, JSON_RPC_INVALID_PARAMS, "Tool arguments must be an object."));
  }
  const handler = Object.hasOwn(TOOL_HANDLERS, params.name) ? TOOL_HANDLERS[params.name] : undefined;
  if (!handler) {
    return c.json(jsonRpcError(id, JSON_RPC_INVALID_PARAMS, `Unknown tool: ${params.name}`));
  }
  const dispatched = await handler({ actor, c, deps, url: new URL(c.req.url) }, args);
  return dispatched.kind === "invalid-params"
    ? c.json(jsonRpcError(id, JSON_RPC_INVALID_PARAMS, dispatched.message))
    : c.json(jsonRpcResult(id, dispatched.result));
};

const dispatchRpc = (c: AppContext, deps: AppDeps, actor: KeyActor, id: JsonRpcId, method: string, params: unknown) => {
  switch (method) {
    case "initialize":
      return handleInitialize(c, deps, actor, id, params);
    case "ping":
      return c.json(jsonRpcResult(id, {}));
    case "tools/list":
      return c.json(jsonRpcResult(id, { tools: TOOLS }));
    case "tools/call":
      return handleToolsCall(c, deps, actor, id, params);
    default:
      return c.json(jsonRpcError(id, JSON_RPC_METHOD_NOT_FOUND, `Method not found: ${method}`));
  }
};

const registerMcpRoutes = (app: Hono<AppEnv>, deps: AppDeps) => {
  // Stateless server: no SSE stream on GET and no server-side session to delete on DELETE.
  app.on(["GET", "DELETE"], "/api/mcp", (c) => {
    c.header("Allow", "POST");
    return c.json({ error: "method-not-allowed" }, 405);
  });

  app.post("/api/mcp", async (c) => {
    const actor = c.get("actor");
    // Only an API Key may speak MCP: browser sessions stay in the UI and never expose multi-Unit
    // or System Administrator access over MCP (ADR-0014).
    if (actor?.kind !== "key") {
      c.header("WWW-Authenticate", "Bearer");
      return c.json({ error: "not-signed-in" }, 401);
    }

    c.header("MCP-Protocol-Version", negotiateVersion(c.req.header("mcp-protocol-version")));

    let payload: unknown;
    try {
      payload = JSON.parse(await c.req.text());
    } catch {
      return c.json(jsonRpcError(null, JSON_RPC_PARSE_ERROR, "Parse error"), 400);
    }

    if (!isPlainObject(payload) || payload.jsonrpc !== "2.0" || typeof payload.method !== "string") {
      return c.json(jsonRpcError(null, JSON_RPC_INVALID_REQUEST, "Invalid Request"), 400);
    }

    // Notifications carry no `id` and expect 202 Accepted with no body under Streamable HTTP.
    if (!Object.hasOwn(payload, "id") || payload.id === undefined) {
      return c.body(null, 202);
    }
    if (!isJsonRpcId(payload.id)) {
      return c.json(jsonRpcError(null, JSON_RPC_INVALID_REQUEST, "Invalid Request"), 400);
    }

    return dispatchRpc(c, deps, actor, payload.id, payload.method, payload.params);
  });
};

export { registerMcpRoutes, TOOLS };
