# PostgreSQL data model

```mermaid
erDiagram
  USERS ||--o{ SESSIONS : owns
  USERS ||--o{ MEMBERS : participates
  ORGS ||--|{ MEMBERS : authorizes
  ORGS ||--o{ PROJECTS : contains
  PROJECTS ||--|{ ENVS : provisions
  PROJECTS ||--o{ FLAGS : defines
  ENVS ||--o{ CONFIGS : isolates
  FLAGS ||--|{ CONFIGS : versions
  ENVS ||--o{ KEYS : issues
  ENVS ||--o{ SEGMENTS : targets
  ENVS ||--o{ AUDIT : records
  ENVS ||--o{ METRICS : aggregates
```

A project starts with development, staging and production. Flag keys are unique per project and metadata is project-wide. Configuration JSON is environment-specific. The engine validates all operands, rule IDs and rollout bounds. Segments are versioned, flat and scoped to one environment. Unique constraints cover memberships, keys, environment names and scoped flag configuration. Indexes support latest changes, member lookup and expired metrics.

Run `pnpm migrate` as a schema owner. The runner obtains a transaction advisory lock, reads public.forge_migrations and applies ordered SQL files exactly once. Add a new migration to evolve a deployed schema. The application uses the private forge schema. Separate the runtime role from the migration owner and revoke PUBLIC access to the ledger. Runtime needs schema usage, sequence usage and data access. Deny direct editing or deleting audit entries.

The metrics primary key combines environment, flag, UTC hour and outcome. SDK results increment counters atomically. Invalid evaluation contexts for known flags use an error outcome. Private targeting payloads and store purchases are excluded from counters. Cleanup removes expired credentials, disposable demo tenants, rate windows and metrics older than 30 days. Schedule `select forge.cleanup()` as the owner every ten minutes. Local alternative: `node scripts/cleanup.mjs`.
