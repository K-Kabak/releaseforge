# Test and performance protocol

Run against disposable PostgreSQL 17 and a local account. See the [README](../README.md) for all commands. SQL integration fixtures use a sentinel error to roll back test data. Browser tests create real demo workspaces and an ordinary local test account. Avoid running registration tests against a shared remote instance.

| Suite           | Assertions                                                                                                                                                                                                          |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| packages/engine | Stable hashing, increasing thresholds, ordered targeting, invalid input, segment exclusion and weighted assignment                                                                                                  |
| tests           | Session rotation, authorization, isolation across two tenants and environments, optimistic writes, one-time codes, configuration recovery, analytics and SDK fallback                                               |
| browser         | Session/SDK credential separation, hostile Origin, revoked key, invalid context, prior segment restoration, registration, project creation, targeting, store, audit, mobile and theme navigation, Swagger rendering |

Local release audit: 11 Vitest cases across three files and 5 Playwright cases passed on Windows. The store and console use separate production servers. CI uses Ubuntu, Node 24 and an isolated PostgreSQL service. The screenshot fixture uses a real private demo and real SDK events. To regenerate images from local builds use a fresh checkout, move the existing gallery to a temporary backup, set CAPTURE=1 and run Playwright. The script skips existing images.

## Release regression

The final audit tested a fresh temporary database on the project Compose instance, ran the ordered migration sequence twice, verified three ledger entries and zero unvalidated forge constraints, executed cleanup and ran all database fixtures. The isolated fixture tests a rejected credential, one valid evaluation, the last allowed hit and a 429 after the budget is spent. The case uses a seeded counter near the threshold to keep CI deterministic.

With Git for Windows and core.autocrlf enabled, use `pnpm exec prettier --check . --end-of-line auto` to validate the local checkout. CI checks the exact LF versions stored in Git. For the hosted smoke test, follow the restricted demo procedure in [deployment](DEPLOYMENT.md).

## Reproducible local measurement

Start the production console with `pnpm start` after building. Run `node scripts/benchmark.mjs` with no other workload using port 3000. The script creates its own demo, issues and revokes an ephemeral credential, performs ten warm-up calls and measures 100 sequential single-flag JSON responses from localhost. It asserts successful HTTP responses and boolean decisions.

A local Windows run on Node v26.4.0 with Docker PostgreSQL 17.11 measured 30.66 ms p50 and 52.44 ms p95. This captures the console's HTTP path, authorization and metric writes. It does not characterize hosted throughput or concurrent request capacity. To compare a new revision, use the same hardware, mode and pool and repeat the run.
