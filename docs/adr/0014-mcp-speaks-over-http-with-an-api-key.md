---
status: accepted
---

# MCP speaks over HTTP at `/api/mcp` with an API Key

AI assistants that support the Model Context Protocol (MCP) should be able to work with a Unit's
Links without each person installing a separate CLI package or widening what a leaked credential can
do.

So the Worker itself serves a stateless MCP Streamable HTTP endpoint at `POST /api/mcp` (returning
`405 Method Not Allowed` on `GET` and `DELETE`), authenticated exclusively with an existing **API
Key** (`Authorization: Bearer lsk_...`). Browser session cookies are refused. Every MCP installation
therefore works out of the box on the Workers Free plan with no Durable Objects and no Workers-only
APIs (ADR-0001), and placing it under `/api/mcp` keeps the top-level flat namespace untouched so no
new **Link Code** is reserved (ADR-0002).

An MCP connection inherits every boundary of the **API Key** it holds: one **Unit** only, 120 calls
per minute, audit history attributed to that key, and the same six operations (creating a Link,
listing/reading the Unit's Links, changing a Target, switching a Link off and on, reading Visits,
and rendering a QR). `list_links` adds client-side filtering and pagination and `get_link` reads one
Link by Link Code, both over the same data `GET /api/links` already returns. `change_target`
requires `expectedTarget` so an assistant must read a Link before updating it and cannot blindly
overwrite a printed Link's Target; every tool carries MCP annotations (`readOnlyHint`,
`destructiveHint`, `idempotentHint`). `get_link_qr` returns concise metadata alongside the
self-contained SVG as an embedded `image/svg+xml` resource, preserving the Link's stored shape and
logo.

The protocol handler (`src/worker/mcp.ts`) is written directly in TypeScript with no extra runtime
dependencies, reusing the same shared validation, **Safety Check**, optimistic locking, QR rendering
and history recording as the REST routes.

## Considered Options

- **A separate local `stdio` npm package** - rejected. It would require publishing and maintaining a
  second package and having Unit staff install Node locally, whereas hosting Streamable HTTP in the
  Worker gives every installation MCP on deploy. Clients that only speak `stdio` can still connect
  through a generic bridge such as `mcp-remote`.
- **Mounting at `/mcp`** - rejected. `"mcp"` is not in `SYSTEM_RESERVED_CODES`; claiming a root
  path could collide with an existing Link Code in an installation.
- **MCP OAuth 2.1 acting as an Account** - rejected for this version. It would add an authorization
  server alongside self-managed login (ADR-0003), introduce personal tokens that the domain model
  avoids, and widen blast radius across multiple Units or System Administrator privileges.
- **Expanding API Key privileges for MCP (Groups, Link history, Unit overview, editing details)** -
  rejected. The same key would gain capabilities outside the API's six operations, widening what a
  leaked key or prompt-injected agent can read or change.
- **Using `@modelcontextprotocol/sdk` + `zod`** - rejected. A stateless Tools-only server speaks
  five JSON-RPC methods; a small zero-dependency handler matches `openapi.ts`, keeps the Worker
  bundle small, and avoids Node-oriented SDK dependencies.
- **Exposing MCP Resources for Links and QR** - deferred. Tool support is universal across MCP
  clients today, whereas `resource_link` and `resources/read` support still varies.
