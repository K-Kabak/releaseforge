<img src="./app/icon.svg" width="48" height="48" alt="ReleaseForge logo">

# ReleaseForge

[![Quality](https://github.com/K-Kabak/releaseforge/actions/workflows/quality.yml/badge.svg)](https://github.com/K-Kabak/releaseforge/actions/workflows/quality.yml)
[![Secret scan](https://github.com/K-Kabak/releaseforge/actions/workflows/secrets.yml/badge.svg)](https://github.com/K-Kabak/releaseforge/actions/workflows/secrets.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-242520)](LICENSE)

Open-source feature flag management and progressive delivery for engineering teams.

**[Open the console](https://releaseforge-jet.vercel.app) · [Launch a private demo](https://releaseforge-jet.vercel.app/demo) · [Visit the example store](https://releaseforge-demo.vercel.app) · [API reference](https://releaseforge-jet.vercel.app/reference)**

[![Console overview in an isolated demo environment](docs/screenshots/dashboard.jpg)](https://releaseforge-jet.vercel.app/demo)

## See a change reach an application

1. Open a private demo, select **development**, then **Open demo store**. Each visit creates a separate organization with a one-hour lifetime.
2. Open **summer-sale**, set the rollout to 0% and save. Refresh the store. Its promotion disappears and the server shows a new decision version.
3. In the audit log, open the earlier configuration for the same key. Restore that version and refresh the store. The promotion returns. Production has independent configuration.
4. Switch the shopper to Pro. Inspect the rule result in the store and run the same attributes in the playground. Only SDK traffic feeds the analytics chart.

The flag configurations are seeded. The store evaluates through the TypeScript SDK on each request. Counts reflect actual evaluation requests in the selected workspace.

| Delivery                                        | Operations                                           |
| ----------------------------------------------- | ---------------------------------------------------- |
| Ordered attribute rules and reusable segments   | Scoped server keys, revocation and last-use metadata |
| Stable percentage rollout and weighted variants | Before/after history and conflict-aware rollback     |
| Separate development, staging and production    | Environment stop, decision reasons and hourly counts |

## Architecture

```mermaid
flowchart LR
  Browser -->|session + origin| Dashboard[Next.js management console]
  Dashboard --> Management[Management routes]
  Management --> DB[(PostgreSQL)]
  Shop[Orbit Store] --> Client[Server SDK]
  Service[Your backend] --> Client
  Client -->|environment bearer key| API[Evaluation routes]
  API --> DB
  API --> Core[Decision engine]
  Management -->|playground| Core
```

The root Next.js application runs the UI and Node.js route handlers. The example under `apps/demo` is an independent Next.js process. The pure engine and the typed SDK live in separate workspace packages. PostgreSQL holds organization memberships, environment configurations, segments, audit snapshots, key digests and usage counters.

```mermaid
sequenceDiagram
  participant Shop Orbit Store server
  participant SDK
  participant API
  participant DB as PostgreSQL
  participant Engine
  Shop->>SDK: Context + per-key defaults
  SDK->>API: POST /api/v1/evaluate/batch
  API->>DB: Verify key, scope and revocation
  API->>DB: Read current configuration and referenced targeting data
  API->>Engine: Evaluate stable cohorts and ordered rules
  Engine-->>API: Values, versions and reasons
  API->>DB: Increment aggregate counters and commit
  API-->>SDK: Decisions indexed by key
  SDK-->>Shop: Decisions with explicit fallbacks
```

**Stack** · Next.js App Router, React, TypeScript, PostgreSQL, node-postgres, Zod, Argon2id, Lucide, CSS custom properties, pnpm workspaces, Vitest, Playwright, Docker Compose, GitHub Actions, Supabase and Vercel. [Architecture decisions](docs/adr/0001-runtime.md)

## Local setup

Install Node.js 24 LTS, pnpm@12.31.0 and Docker with the Compose plugin. From a new checkout run

```sh
git clone https://github.com/K-Kabak/releaseforge.git
cd releaseforge
corepack enable
pnpm install --frozen-lockfile
cp .env.example .env
```

Replace both local password placeholders with the same random, URL-safe value. Windows PowerShell supports `Copy-Item .env.example .env`. Keep the two localhost origins exactly as written. Next.js reads the root environment for the console. The store uses the sample localhost defaults unless configured separately.

```sh
docker compose up -d --wait
pnpm migrate
pnpm dev
```

In a second terminal run `pnpm --filter ./apps/demo dev`. Open [the console](http://localhost:3000) or [a fresh demo](http://localhost:3000/demo). The example store listens on [port 3001](http://localhost:3001). The demo button starts the one-use handoff. To test a personal project, set a **server-only** SDK_KEY in the demo service and create matching flag keys. For a fresh account, register, create a project, create a flag, enable it, set its rollout and save. Stop the servers with Ctrl+C and run `docker compose stop` to retain local data.

| Variable          | Consumer and meaning                                        |
| ----------------- | ----------------------------------------------------------- |
| POSTGRES_PASSWORD | Local Compose database password                             |
| DATABASE_URL      | Management and evaluation runtime connection                |
| MIGRATION_URL     | Optional schema-owner connection for migrations and cleanup |
| DATABASE_CA       | Hosted runtime PEM root certificate, with verified TLS      |
| APP_URL           | Exact console origin for CSRF checks and the store's SDK    |
| DEMO_URL          | Exact store origin for handoff and redirects                |
| SDK_KEY           | Optional static credential in the store process only        |

Use least-privilege runtime credentials. Read [deployment](docs/DEPLOYMENT.md), [database setup](docs/DATABASE.md) and [security](docs/SECURITY.md) before hosting.

## Integrate a service

Issue an environment key and copy it immediately to your server secret store. The workspace SDK is available as source and a locally built ESM tarball. From the repository run `pnpm --filter ./packages/sdk pack --pack-destination .local`. Install the resulting archive in your service with `pnpm add <path-to-tgz>`.

```ts
import { ReleaseForge } from "@releaseforge/sdk";

const flags = new ReleaseForge({
  baseUrl: "https://releaseforge-jet.vercel.app",
  key: process.env.SDK_KEY!,
  timeoutMs: 1500,
});
const visitor = { userId: "alice", attributes: { plan: "pro" } };
const decision = await flags.evaluate("summer-sale", visitor, false);
const checkout = await flags.boolean("express-checkout", visitor, false);
const color = await flags.variant("checkout-color", visitor, "control");
const batch = await flags.batch(
  { "summer-sale": false, "express-checkout": false },
  visitor,
);
```

```sh
curl -sS -X POST "$APP_URL/api/v1/evaluate" \
  -H "Authorization: Bearer $SDK_KEY" -H "Content-Type: application/json" \
  --data '{"key":"summer-sale","context":{"userId":"alice","attributes":{"plan":"pro"}}}'
```

A disabled flag returns false. A missing key, timeout or transport failure uses the fallback supplied by the caller. A retry may increase request counts. The server stores neither the targeting attributes nor user identifiers from evaluation requests. [API contracts](docs/API.md) · [SDK package](packages/sdk/README.md)

## Verification

Run the following against a local test database after applying migrations. Stop development servers before production builds.

```sh
pnpm exec prettier --check .
pnpm lint
pnpm check
pnpm test
pnpm build
pnpm --filter ./apps/demo build
pnpm exec playwright install chromium --only-shell
pnpm exec playwright test
pnpm audit --prod --audit-level high
```

[Testing strategy and measurements](docs/TESTING.md) · [Definition of done](docs/DEFINITION_OF_DONE.md) · [Progress](PLAN.md)

## Product gallery

All images come from browser automation against running local builds.

| Flags                                             | Configuration                                                  |
| ------------------------------------------------- | -------------------------------------------------------------- |
| ![Feature flags](docs/screenshots/flags.jpg)      | ![Targeting configuration](docs/screenshots/configuration.jpg) |
| ![Rollout controls](docs/screenshots/rollout.jpg) | ![Live playground result](docs/screenshots/playground.jpg)     |
| ![SDK analytics](docs/screenshots/analytics.jpg)  | ![Change comparison](docs/screenshots/audit.jpg)               |
| ![Dark theme](docs/screenshots/dark.jpg)          | ![Orbit store decisions](docs/screenshots/store.jpg)           |

[Landing page](docs/screenshots/landing.jpg) · [Mobile navigation and flags](docs/screenshots/mobile.jpg)

## Limits and roadmap

Roles apply to projects through organization membership. Membership requires an existing account. Email verification, recovery by email and enterprise SSO are outside this release. The management snapshot has bounded list sizes. Evaluation reads the primary database on every call, so clients need an explicit outage policy. Analytics measure decisions and invalid context requests for known keys. Network failures that never reach the server are local SDK events.

Next priorities are verified invitations, project-specific role overrides, cursor pagination for large inventories and signed configuration streaming with measured staleness bounds.

AI-assisted development with OpenAI Codex covered design, implementation, automated testing, deployment work and documentation. The repository records the evidence and outstanding trade-offs. [Contributing](CONTRIBUTING.md) · [Security reports](SECURITY.md) · [MIT license](LICENSE)
