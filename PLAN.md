# ReleaseForge · Delivery log

Updated 2026-12-28. The application revision verified during delivery is [84836bd](https://github.com/K-Kabak/releaseforge/commit/84836bd5f60eb85ba1cdef5d804b058175539af1). Resume from this file, AGENTS.md, Git history and [GitHub milestones](https://github.com/K-Kabak/releaseforge/milestones?state=all).

| Stage        | Issue       | Evidence                                                                                                                      |
| ------------ | ----------- | ----------------------------------------------------------------------------------------------------------------------------- |
| 0 Discovery  | #1 closed   | Public repository and planning baseline                                                                                       |
| 1 Foundation | #2 closed   | PR #12, locked workspace, PostgreSQL and CI                                                                                   |
| 2 Identity   | #3 closed   | PR #19, sessions and two-tenant permission fixtures                                                                           |
| 3 Engine     | #4 closed   | Deterministic targeting, rollout and segment tests                                                                            |
| 4 REST       | #5 closed   | Scoped SDK keys, audit transactions and version conflicts                                                                     |
| 5 SDK        | #6 closed   | PR #20, separate example store, key fallback and live targeting                                                               |
| 6 Console    | #7 closed   | Responsive management screens and theme switching                                                                             |
| 7 Operations | #8 closed   | Playground, emergency stop, restore, counters and history                                                                     |
| 8 Hardening  | #9 closed   | PR #21, session invalidation, verified database TLS and negative API cases                                                    |
| 9 Delivery   | #10 and #22 | PR #23 added weighted variants. The documentation PR for #10 carries the delivery evidence and closes the milestone on merge. |
| 10 Audit     | #11 open    | Pending. Stop after delivery.                                                                                                 |

## Delivery evidence

- [Production console](https://releaseforge-jet.vercel.app) and [example store](https://releaseforge-demo.vercel.app) are separate Vercel projects. Begin at [the private demo](https://releaseforge-jet.vercel.app/demo) to connect the store. A dedicated free Supabase database runs three migrations and scheduled expiration. The runtime login has restricted grants. Use the connected providers if the local Vercel CLI is signed out.
- [Secret scan](https://github.com/K-Kabak/releaseforge/actions/runs/52151900702) and [Quality](https://github.com/K-Kabak/releaseforge/actions/runs/52151900652) passed on the application revision. Local runs passed 10 unit/integration cases, 5 Playwright cases and both application builds. See [measurements](docs/TESTING.md).
- Hosted Chromium verified a private session, real store changes, historical restore, targeting, analytics, dark mode and mobile navigation. The anonymous workspace and missing credential returned 401. The HTTP surfaces and SDK example are documented in [deployment](docs/DEPLOYMENT.md) and [README](README.md). Eleven genuine browser images are tracked in docs/screenshots.
- Decisions: Next.js Node routes and pg, independent server SDK, deterministic engine, database-backed scopes, counters and rate limiting. See the [architecture](docs/ARCHITECTURE.md) and [limitations](docs/SECURITY.md).

## Handoff

Delivery evidence is attached to #10 and its linked PR. Local services may be stopped after checks. To resume, run `docker compose up -d --wait` and follow the README. Preserve volumes. Hosted projects are independent of this machine.

The next authorized milestone would be #11. Reconcile open items and required checks on main, verify the final deployment revision, review remaining risks and decide release eligibility. No release tag or GitHub release has been created. Leave audit work for the next milestone.
