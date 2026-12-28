# ReleaseForge · Delivery log

Updated 2026-12-29. The revision originally tested during delivery was [84836bd](https://github.com/K-Kabak/releaseforge/commit/84836bd5f60eb85ba1cdef5d804b058175539af1). Resume from this file, AGENTS.md, Git history and [GitHub milestones](https://github.com/K-Kabak/releaseforge/milestones?state=all).

| Stage        | Issue                                                    | Evidence                                                                                                                                                   |
| ------------ | -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0 Discovery  | #1 closed                                                | Public repository and planning baseline                                                                                                                    |
| 1 Foundation | #2 closed                                                | PR #12, locked workspace, PostgreSQL and CI                                                                                                                |
| 2 Identity   | #3 closed                                                | PR #19, sessions and two-tenant permission fixtures                                                                                                        |
| 3 Engine     | #4 closed                                                | Deterministic targeting, rollout and segment tests                                                                                                         |
| 4 REST       | #5 closed                                                | Scoped SDK keys, audit transactions and version conflicts                                                                                                  |
| 5 SDK        | #6 closed                                                | PR #20, separate example store, key fallback and live targeting                                                                                            |
| 6 Console    | #7 closed                                                | Responsive management screens and theme switching                                                                                                          |
| 7 Operations | #8 closed                                                | Playground, emergency stop, restore, counters and history                                                                                                  |
| 8 Hardening  | #9 closed                                                | PR #21, session invalidation, verified database TLS and negative API cases                                                                                 |
| 9 Delivery   | #10 and #22 closed                                       | PRs #23 and #24, weighted variants, hosting, screenshots and operator documentation.                                                                       |
| 10 Audit     | [#11](https://github.com/K-Kabak/releaseforge/issues/11) | [PR #25](https://github.com/K-Kabak/releaseforge/pull/25) covers the credential quota fix and the release review. See the issue for the post-merge record. |

## Delivery evidence

- [Production console](https://releaseforge-jet.vercel.app) and [example store](https://releaseforge-demo.vercel.app) are separate Vercel projects. Begin at [the private demo](https://releaseforge-jet.vercel.app/demo) to connect the store. A dedicated free Supabase database runs three migrations and scheduled expiration. The runtime login has restricted grants. Use the connected providers if the local Vercel CLI is signed out.
- [Secret scan](https://github.com/K-Kabak/releaseforge/actions/runs/52151900702) and [Quality](https://github.com/K-Kabak/releaseforge/actions/runs/52151900652) passed on the application revision. Local runs passed 10 unit/integration cases, 5 Playwright cases and both application builds. See [measurements](docs/TESTING.md).
- Hosted Chromium verified a private session, real store changes, historical restore, targeting, analytics, dark mode and mobile navigation. The anonymous workspace and missing credential returned 401. The HTTP surfaces and SDK example are documented in [deployment](docs/DEPLOYMENT.md) and [README](README.md). Eleven genuine browser images are tracked in docs/screenshots.
- Decisions: Next.js Node routes and pg, independent server SDK, deterministic engine, database-backed scopes, counters and rate limiting. See the [architecture](docs/ARCHITECTURE.md) and [limitations](docs/SECURITY.md).

## Final audit · v1.0.0

Scope: reconcile the delivered application with [the release checklist](docs/DEFINITION_OF_DONE.md). The baseline was main after PR #24 with matching production Git revisions. The local checkout had no pending edits on entry. There were six open dependency maintenance PRs (#13–#18). These remain independent of the release.

- Reviewed management and SDK boundaries, tenant joins, roles, targeting order, deterministic rollout, versioned updates, rollback, SDK defaults, migration integrity and server-only deployment configuration.
- Fixed per-key quota writes for unverified credentials. Address throttling remains ahead of parsing. Added a PostgreSQL regression for invalid keys, the final accepted request and the first rejected one.
- Applied all three migrations to an empty disposable database, ran the migration runner again, checked constraint validation and executed cleanup. Verified production migration count, cleanup history, private schema privileges and restricted audit mutation grants by metadata only.
- Verified 11 unit/integration cases, five local Chromium cases, both production builds, lint, formatting, type checks, a production dependency audit and redacted Gitleaks scans. The initial local format run encountered Windows checkout line endings. See [testing](docs/TESTING.md).
- Enabled GitHub vulnerability alerts and a main ruleset requiring a pull request, resolved conversations and passing GitHub Actions quality and scan checks. Known limits include manual confirmation of email ownership, no MFA, bounded management snapshots and a database read per decision. See [security](docs/SECURITY.md).
- Publication gate: require green checks on the actual merge SHA, verify that both production aliases serve that SHA, repeat the isolated store rollout and restore, and verify the tag and release URLs. The immutable [release record](https://github.com/K-Kabak/releaseforge/releases/tag/v1.0.0) and [#11](https://github.com/K-Kabak/releaseforge/issues/11) are the source of post-merge evidence. Record any failure there before stopping.

## Handoff

Resume on main with the linked release record and #11. Recheck the public demo after any deployment or database migration. Keep credentials and database volumes private. No paid resources were provisioned. The local Compose database can be stopped after checks and resumed with `docker compose up -d --wait`. There is no further planned implementation milestone.
