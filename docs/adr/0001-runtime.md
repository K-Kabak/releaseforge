# ADR 1 · Ship the control plane and evaluation endpoints together

Accepted for the portfolio release.

A Next.js App Router deployment keeps management cookies and write requests on one origin. Node Route Handlers can host native Argon2 and pg. A separate Next.js storefront can only read decisions through the SDK. No persistent Nest server is needed on the free hosting plan.

Use pnpm workspaces and a frozen lockfile for both apps. The engine is pure apart from deterministic Node hashing. Direct parameterized SQL exposes tenant joins, lock ordering, conflict checks and audit transactions. PostgreSQL also handles rate windows and metrics. Keeping these operations in a single store reduces stale configuration races during rollback.

Costs include primary database dependency and per-key contention during bursts. Measure database load before introducing Redis or stream processing. A future cache must check the latest generation on every read, prevent stale writes and pass a committed emergency-stop test before rollout.
