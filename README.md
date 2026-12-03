# 🔗 linkstead

Permanent links and QR codes under your organization's own domain, whose **destination can change
after they have been printed**. A poster, a flyer or a conference badge printed today still leads to
the right place when the page it points to moves next year.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/holedev/linkstead)
[![CI](https://github.com/holedev/linkstead/actions/workflows/ci.yml/badge.svg)](https://github.com/holedev/linkstead/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**English** · [Tiếng Việt](README.vi.md)

<p align="center">
  <img src="docs/images/en/hero.svg" width="620" alt="A link printed on a poster is opened on a phone, and leads to its new destination">
</p>

## ✨ Features

### Change where it leads, with care

<img src="docs/images/en/target-change.svg" width="420" align="right" alt="Changing a destination: the old one crossed out, the new one confirmed, and who did it kept below">

- **Permanent links**: Every link has a Link Code (`/conference-2027`) that never changes. A deleted
  link keeps its code, so a printed QR never leads somewhere new by accident; only a system
  administrator can free a code, by purging the deleted link.
- **Controlled changes**: Changing a destination requires a confirmation that shows the old and the
  new one. Every change is recorded with who made it.
- **Redirect types**: Each link redirects with 302 (the default), 307, 301 or 308. Every redirect
  is sent uncached, so a changed destination always takes effect.
- **Path forwarding**: A link can pass on whatever follows its code: with `gh` pointing at
  `https://github.com/holedev`, `/gh/x` reaches `https://github.com/holedev/x`. Off unless switched
  on for that link, and never reaching above the destination's own path.

<br clear="right">

### QR codes with a logo

<img src="docs/images/en/qr.svg" width="420" align="right" alt="The same QR drawn in squares and in dots, each with a logo in the middle">

- A QR carries the link, never the destination, so it can be printed before the destination is
  final.
- The logo in the middle can be set by the organization, by a unit, or for a single link. The
  system sizes it and raises error correction, so every QR still scans.
- Squares or dots, SVG or PNG.

<br clear="right">

### Owned by units, not people

<img src="docs/images/en/units.svg" width="420" align="right" alt="A unit owns its links and its API key, while the people around it come and go">

- **Units**: Links belong to units (a department, a journal, an office), so they stay when the
  person who made them leaves. Units sort their links into groups.
- **REST API & MCP**: Units issue API keys so their own software - or an AI assistant speaking the
  Model Context Protocol (MCP) - can create links and change destinations. A key acts on its own
  unit's links only. Documented with OpenAPI, Swagger UI and an MCP endpoint at `/api/mcp`.

<br clear="right">

### Visits, without watching visitors

<img src="docs/images/en/visits.svg" width="420" align="right" alt="Visits by day, by country and by device, with a mark that no visitor is identified">

- Visits are counted per link per day, by country, referring site, device and browser.
- They are the first screen after signing in: each stretch beside the one before it, and the days
  split by link, group or source to see which one moved.
- Nothing that identifies a visitor is kept: no IP address, no user agent. Preview bots from chat
  apps are left out.

<br clear="right">

### Checked for safety

<img src="docs/images/en/safety.svg" width="420" align="right" alt="A shield checked again every day, and the warning page a listed destination gives">

- Destinations listed by Google Safe Browsing as phishing or malware are refused, and every
  destination is checked again daily.
- A link whose destination becomes listed warns its visitors instead of sending them on.

<br clear="right">

### And also

- **Passwords and expiry**: A link can ask for a password before sending visitors on, and can expire
  at a set time. An expired link keeps its code.
- **Bulk creation**: Import a CSV, review every row, and download all the QR codes as one zip.
- **Your data stays yours**: Units download their data as CSV. A system administrator can export
  everything to a file that another installation can import.
- **Your organization's own**: The name, colour, logo, email domains, language (English or
  Vietnamese) and time zone are set in the UI. The pages visitors meet - the introduction at `/`,
  notices, the password page - take your colour and speak the visitor's language: the one their
  browser asks for, else yours, with a switch to the other.

## ⚖️ Comparison

linkstead is narrower than most open-source URL shorteners: one organization, one domain, and links
meant to be printed. This is how it compares with five well-known projects, as their own READMEs and
documentation describe them.

| | linkstead | [Sink](https://github.com/miantiao-me/Sink) | [Dub](https://github.com/dubinc/dub) | [Shlink](https://github.com/shlinkio/shlink) | [YOURLS](https://github.com/YOURLS/YOURLS) | [Kutt](https://github.com/thedevs-network/kutt) |
| --- | --- | --- | --- | --- | --- | --- |
| Runs on | Cloudflare Workers, D1 | Cloudflare Workers, D1, KV | Next.js, MySQL, Redis, Tinybird | PHP; MySQL, MariaDB, PostgreSQL, SQL Server or SQLite | PHP, MySQL or MariaDB | Node.js; SQLite, PostgreSQL or MySQL |
| License | MIT | AGPL-3.0 | AGPL-3.0, parts commercial | MIT | MIT | MIT |
| Destination can be changed | ✅ | ✅ | ✅ | ✅ | — | ✅ |
| Change confirmed old → new, history of who | ✅ | — | — | — | — | — |
| Deleted code never reused by accident | ✅ | — | — | — | — | — |
| Links owned by a team, not a person | ✅ units | only in S.EE, its paid service | ✅ workspaces | — | — | — |
| QR with a logo | ✅ organization, unit or link | — | ✅ | QR without logo, deprecated | — | — |
| Password / expiry | ✅ / ✅ | ✅ / ✅ | ✅ / ✅ | — / ✅ | — | ✅ / ✅ |
| Destinations checked for malware | ✅ Google Safe Browsing, daily | ✅ DNS check | — | — | — | — |
| Visitor IP address | never stored | — | — | anonymized by default | — | — |
| Several domains | ❌ one per installation | — | ✅ | ✅ | — | custom domain |
| Device or country targeting | ❌ | ✅ | ✅ | ✅ device rules | — | — |
| API key limited to | its unit's links | — | — | its own links or one domain | — | — |
| Vietnamese UI | ✅ | ✅ | — | — | — | — |
| Plugins | ❌ | — | — | — | ✅ | — |

✅ yes · ❌ no, by design · — not stated in the project's README or documentation (it may exist, for
example as a plugin). Checked in November 2026 against each project's GitHub README and its
documentation ([Sink](https://docs.sink.cool), [Dub](https://dub.co/help),
[Shlink](https://shlink.io/documentation/), [YOURLS](https://yourls.org/docs/)). Corrections are
welcome.

**When another project fits better**

- **Sink**: you want a light shortener on Cloudflare too, with routing by country or device, AI
  slugs and a real-time globe of visits.
- **Dub**: you run marketing links across several domains and want conversion tracking, geo and
  device targeting, and a hosted option.
- **Shlink**: you prefer PHP and your own database, need several domains or rule-based redirects,
  and drive it through its API and CLI.
- **YOURLS**: you want the simplest PHP install on ordinary hosting and a large plugin ecosystem.
- **Kutt**: you want a Node.js shortener for the public, with custom domains, OIDC sign-in and
  browser extensions.

Choose linkstead when the links are printed, belong to an organization's units rather than to people,
and must keep working - and keep being trusted - for years.

## 🛠 Tech Stack

| Layer | Technology |
| --- | --- |
| Runtime | [Cloudflare Workers](https://workers.cloudflare.com) (one Worker serves everything) |
| API and redirects | [Hono](https://hono.dev) |
| Admin UI (`/app`) | React 19, Vite, Tailwind CSS 4, [shadcn/ui](https://ui.shadcn.com) |
| Database | Cloudflare D1 (SQLite) via [Drizzle ORM](https://orm.drizzle.team) |
| File storage | Cloudflare R2 (logos) |
| Analytics (optional) | Workers Analytics Engine |
| Tooling | TypeScript, Vitest, [Biome](https://biomejs.dev) via [Ultracite](https://www.ultracite.ai), Husky, commitlint |

The request handling relies on no Workers-only API. Storage sits behind two interfaces, `Store` and
`LogoFiles`, so moving to another platform means rewriting only those.

## 🚦 Getting Started

### Prerequisites

- A [Cloudflare account](https://dash.cloudflare.com/sign-up). The Workers Free plan is enough.
- A domain on Cloudflare for your links. **Choose it before printing anything**: a QR carries the
  domain it was made under.
- For deploying by hand or developing: Node.js 22 and pnpm 11.20.0 (pinned in `mise.toml`).

### Option 1: Deploy to Cloudflare (recommended)

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/holedev/linkstead)

The button copies this repository into your GitHub account, creates the D1 database and the R2
bucket, runs the migrations and deploys. It asks for one secret, `BOOTSTRAP_TOKEN`
([see below](#-environment-variables)). Then open `/app` and
[create the first administrator](#create-the-first-administrator).

### Option 2: Deploy by hand

```bash
git clone https://github.com/holedev/linkstead.git
cd linkstead

# use the pinned toolchain (optional)
mise install

pnpm install
pnpm exec wrangler login

# create the database, once (answer "No" when asked to add it to wrangler.jsonc)
pnpm exec wrangler d1 create linkstead

# build the UI, apply migrations and deploy
pnpm run deploy

# set the setup code
pnpm exec wrangler secret put BOOTSTRAP_TOKEN
```

The database must exist before the first deploy, because `pnpm run deploy` applies the migrations
before it deploys. The binding `DB` is already in `wrangler.jsonc` and wrangler finds the database
by its name, so no id needs adding. The bucket is created on the first deploy. Use
`pnpm run deploy`: `pnpm deploy` is a different, built-in pnpm command.

To keep your own configuration (another Worker name, an existing database, a cron at another hour),
copy `wrangler.jsonc` into your own deploy setup and update linkstead by moving to a newer release.
Run `pnpm db:migrate:remote` before deploying a release that adds migrations.

### Local development

```bash
pnpm install

# set up local secrets, then fill in BOOTSTRAP_TOKEN
cp .dev.vars.example .dev.vars

pnpm db:migrate:local
pnpm build:ui
pnpm dev
```

The Worker runs at `http://localhost:8787` and the UI at `http://localhost:8787/app`. For hot reload
while working on the UI, run `pnpm dev:ui` in a second terminal; it calls the Worker that `pnpm dev`
started.

## 🔐 Environment Variables

These are the values **you create**. In production, set secrets with
`pnpm exec wrangler secret put <NAME>` or in the Cloudflare dashboard (**Workers & Pages → your
Worker → Settings → Variables and Secrets**). Set variables under `vars` in `wrangler.jsonc` or on
the same dashboard page. Locally, put both in `.dev.vars`.

| Name | Type | Required | Description |
| --- | --- | --- | --- |
| `BOOTSTRAP_TOKEN` | Secret | **Yes**, until the first administrator exists | The setup code the first-run screen asks for. It stops anyone who reaches a fresh installation before you from taking it over. Afterwards it is used only to import an export. |
| `SAFE_BROWSING_KEY` | Secret | No | A Google Safe Browsing API key. With it, destinations are checked when set and again every day. See [the safety check](#turn-on-the-safety-check). |
| `CF_ACCOUNT_ID` | Variable | With Analytics Engine | Your Cloudflare account ID, where the Analytics Engine dataset lives. |
| `CF_API_TOKEN` | Secret | With Analytics Engine | A Cloudflare API token with **Account → Account Analytics → Read**, used to read visits back. |
| `VISIT_DATASET` | Variable | No | The Analytics Engine dataset name, if it is not `linkstead_visits`. |

Generate a strong `BOOTSTRAP_TOKEN`:

```bash
openssl rand -base64 32
```

A local `.dev.vars` looks like this:

```bash
BOOTSTRAP_TOKEN=your-long-random-setup-code
# SAFE_BROWSING_KEY=
# CF_ACCOUNT_ID=
# CF_API_TOKEN=
```

**Bindings** are declared in `wrangler.jsonc`. You do not create their values yourself:

| Binding | Type | Description |
| --- | --- | --- |
| `DB` | D1 database | Everything the system keeps. Created by the Deploy button, or by hand with `wrangler d1 create linkstead`. |
| `LOGOS` | R2 bucket | Logo files for QR codes and the UI. Created on the first deploy. Without it, the system runs without logos. |
| `ASSETS` | Static assets | The built admin UI, served under `/app`. |
| `VISIT_EVENTS` | Analytics Engine dataset | Optional. Commented out by default; see [Analytics Engine](#turn-on-analytics-engine-optional). |

> [!NOTE]
> The organization's settings (name, language, time zone, colour, email domains) are **not**
> environment variables. They are set in the UI and stored in the database.
> Cron schedules live under `triggers.crons` in `wrangler.jsonc`.

## ⚙️ Configuration

### Create the first administrator

There is no open sign-up, and the system sends no email. While an installation has no system
administrator, `/app` shows a **first-run screen** instead of the sign-in page. Enter:

- the setup code (`BOOTSTRAP_TOKEN`);
- your email and a password of at least 12 characters;
- your organization's name, language and time zone, and optionally the email domains that accounts
  must use;
- the name of your first unit, which you will manage.

You are signed in at once and can create links straight away. Everyone after you is added by
someone already inside.

Once you are in, you can delete the setup code with
`pnpm exec wrangler secret delete BOOTSTRAP_TOKEN`, unless you plan to import an export.

<details>
<summary>Bootstrapping from a script</summary>

Call `/api/bootstrap`. The answer carries a one-time link for setting the password.

```bash
curl -X POST https://<your-worker>/api/bootstrap \
  -H "Authorization: Bearer <setup-code>" \
  -H "Content-Type: application/json" \
  -d '{"email":"you@example.org","name":"Example University","emailDomains":["example.org"],"language":"en","timeZone":"Europe/Berlin","brandColor":"#1d4ed8","unitName":"Communications Office"}'
```

`language` is `en` or `vi`. `timeZone` is an IANA name. `brandColor` must be dark enough for white
text. `unitName` defaults to the organization's name. Every field except `email` is optional.

</details>

After that, a unit's members, API keys and QR logo are managed from the sidebar. Everything
system-wide is under **System administration**, in the menu under your name at the bottom left:
the organization, units, links of every unit, administrators, reserved codes and the export.

Moving from another installation? Import its export before bootstrapping; see
[docs/export-and-import.md](docs/export-and-import.md).

### Turn on the safety check

Destinations are checked with Google Safe Browsing, which is free but needs an API key.

1. In the [Google Cloud Console](https://console.cloud.google.com/), create or choose a project and
   enable the **Safe Browsing API**.
2. Create an API key under **APIs & Services → Credentials**.
3. Give it to the Worker:

   ```bash
   pnpm exec wrangler secret put SAFE_BROWSING_KEY
   ```

Without the key the system still runs, but checks nothing. The daily check runs at the time set in
`triggers.crons` (UTC).

To see what is set up, open **System administration → Integrations**. It shows whether Safe
Browsing, Analytics Engine and logo storage are set up and working, when each scheduled job last
ran, and the steps to set up the ones that are missing. From there a System Administrator can also
switch the safety check off for the whole organization, and exempt a link whose destination Google
lists by mistake.

### Turn on Analytics Engine (optional)

Visits can go through [Workers Analytics Engine](https://developers.cloudflare.com/analytics/analytics-engine/)
instead of one D1 write each. It suits links that are scanned many thousands of times a day, and
adds a view of visits by hour of day over the last three months. A quarter-hourly cron rolls the
events into the same daily counts. Nothing more is recorded about visitors: no IP address, no user
agent.

1. Uncomment the binding in `wrangler.jsonc`:

   ```jsonc
   "analytics_engine_datasets": [{ "binding": "VISIT_EVENTS", "dataset": "linkstead_visits" }],
   ```

2. Set `CF_ACCOUNT_ID` as a variable and `CF_API_TOKEN` as a secret:

   ```bash
   pnpm exec wrangler secret put CF_API_TOKEN
   ```

3. Deploy. If any of the three is missing, visits keep going to D1 directly.

## 🔌 API

Interactive documentation is served at **`/app/api-docs`** (Swagger UI, no sign-in needed). The
OpenAPI description at `/api/openapi.json` can be used to generate clients.

A unit manager issues API keys in the UI (**API Keys**). A key is shown once. Send it as
`Authorization: Bearer <key>`. A key works only on its own unit's links and allows up to 120 calls
a minute.

| Task | Route |
| --- | --- |
| Create a link | `POST /api/links`: `{ "name", "target", "code"?, "note"?, "groupId"?, "redirectType"? }` |
| List the unit's links | `GET /api/links` |
| Change the destination | `PUT /api/links/:code/target`: `{ "target" }` |
| Switch off / on | `POST /api/links/:code/disable`, `POST /api/links/:code/enable` |
| Read visits | `GET /api/links/:code/visits` |
| Get the QR (SVG) | `GET /api/links/:code/qr`, optionally `?style=light-on-dark`, `blue-on-light`, `dark-on-clear` or `light-on-clear` |

```bash
curl -X POST https://<your-worker>/api/links \
  -H "Authorization: Bearer <api-key>" \
  -H "Content-Type: application/json" \
  -d '{"name":"Conference poster, A3 print","target":"https://example.org/conference","code":"conference-2027"}'
```

The API deliberately does only these six things. Every change made through it is recorded under the
key that made it. Accounts, units, keys and settings are managed in the UI only.

### MCP server

The same API key also connects AI assistants that speak the Model Context Protocol (MCP) over HTTP
at **`https://<your-worker>/api/mcp`** (see `/app/api-docs` for a copyable snippet):

```json
{
  "mcpServers": {
    "linkstead": {
      "type": "http",
      "url": "https://<your-worker>/api/mcp",
      "headers": {
        "Authorization": "Bearer <api-key>"
      }
    }
  }
}
```

It exposes the same six operations as eight tools - `list_links` and `get_link` both read the unit's
links; then `create_link`, `change_target`, `disable_link`, `enable_link`, `get_link_visits` and
`get_link_qr` - scoped strictly to the key's unit
and logged under that key. Changing a destination through MCP requires `expectedTarget` so an
assistant always reads the current destination first.

## 📁 Project Structure

```
├── src/
│   ├── domain/          # Business rules, pure and unit-tested (link codes, targets, QR, visits)
│   ├── db/              # Drizzle schema
│   ├── worker/          # The Worker: Hono app, routes, D1 store, visitor pages, tests
│   │   └── routes/      # API routes by area (links, units, admin, auth, QR, stats, export)
│   └── ui/              # Admin UI (React), built into dist/client/app
│       ├── components/  # App components and shadcn/ui
│       ├── pages/       # Screens
│       └── i18n/        # English and Vietnamese
├── migrations/          # D1 migrations, applied on deploy
├── docs/
│   └── export-and-import.md
├── CONTEXT.md           # The project's vocabulary
├── AGENTS.md            # Design rules, route list, layout
└── wrangler.jsonc       # Worker configuration and bindings
```

## 🧪 Testing

```bash
pnpm test          # Vitest, against a real local D1 with the real migrations
pnpm check-types   # TypeScript, for the Worker and the UI
pnpm lint:check    # Biome
pnpm docs:images   # redraw docs/images from src/worker/illustrations.tsx
```

The pictures in this README are the ones the page at `/` draws, exported in the default colour and
in each language (`docs/images/en`, `docs/images/vi`). A test fails when they are out of date.

Commits follow [Conventional Commits](https://www.conventionalcommits.org), checked by commitlint.
Staged files are formatted and linted before each commit.

## 📚 Documentation

- [CONTEXT.md](CONTEXT.md): the project's vocabulary (Link, Link Code, Target, Unit, Visit...).
- [AGENTS.md](AGENTS.md): for contributors: design rules, the full route list and the code layout.
- [docs/export-and-import.md](docs/export-and-import.md): moving to another installation.

## 📝 License

MIT. See [LICENSE](LICENSE) and [NOTICE](NOTICE).

## 👨‍💻 Author

[@holedev](https://github.com/holedev)
