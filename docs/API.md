# HTTP API v1

[Swagger UI](https://releaseforge-jet.vercel.app/reference) and the [OpenAPI document](../public/openapi.json) cover request schemas. Mount all paths under /api/v1. Send JSON, the management session cookie and an Origin matching APP_URL on management mutations. SDK requests use Authorization Bearer.

## Accounts

- POST /register takes email, password (12–128 characters) and optional organization. POST /login accepts the same credentials. Both issue a session cookie. POST /logout revokes the active session. POST /password with current and next invalidates all sessions.
- POST /demo creates a private expiring workspace. POST /environments/{env}/handoff issues a private one-time preview code. The store server exchanges the code at POST /redeem within 60 seconds.
- GET /workspace?org=UUID&env=UUID&page=0 returns session identity, authorized organizations, team, project environments, current flags, segments, key metadata, audit history and metrics. The console uses 25 entries per audit page starting at zero. Workspace snapshots have limits of 500 flags, 100 segments, 100 keys and 100 members.
- POST /organizations takes name. POST /organizations/{org}/projects provisions a project. POST /organizations/{org}/rename changes the organization name. POST /organizations/{org}/members accepts the registered email and a role or REMOVE.

## Management commands

All operations below are POSTs relative to /environments/{env}. Versioned writes require a fresh version. Review the current state after a conflict.

| Command    | Data                                                                           | Result                                         |
| ---------- | ------------------------------------------------------------------------------ | ---------------------------------------------- |
| flags      | key, description, tags                                                         | Project flag ID. Initially disabled            |
| metadata   | flagId, description, tags, archived                                            | Project-wide metadata                          |
| config     | flagId, version, config                                                        | New config and version                         |
| segments   | name, description, include, exclude, conditions and optionally id with version | Saved segment ID, version and data             |
| rollback   | flagId, version, auditId as a decimal string                                   | Historical state saved under a new version     |
| kill       | killed boolean                                                                 | Stop or resume evaluation for this environment |
| keys       | label                                                                          | ID, prefix and one-time secret                 |
| revoke     | id                                                                             | Permanently revoke a key                       |
| playground | key, context                                                                   | One decision without incrementing metrics      |

Use conditions with a field, op and scalar value or homogeneous array. Supported operators are eq, neq, contains, in, notIn, gt, lt. Use userId for identity. Other fields come from attributes. A segment has explicit includes and excludes. A rule contains an id, conditions, an optional segment UUID and the boolean to serve.

```json
{
  "enabled": true,
  "defaultValue": false,
  "rollout": 2500,
  "rules": [
    {
      "id": "paid",
      "conditions": [{ "field": "plan", "op": "eq", "value": "pro" }],
      "value": true
    }
  ],
  "variants": [
    { "name": "control", "weight": 6000 },
    { "name": "treatment", "weight": 4000 }
  ]
}
```

## Delivery

POST /evaluate takes a key and context. POST /evaluate/batch takes keys (1–50) with a shared context and returns a dictionary by key. Both infer the environment exclusively from the credential.

```sh
curl -sS -X POST "$APP_URL/api/v1/evaluate" \
  -H "Authorization: Bearer $SDK_KEY" -H "Content-Type: application/json" \
  --data '{"key":"summer-sale","context":{"userId":"alice","attributes":{"plan":"pro"}}}'
```

Successful decisions carry value, version, reason, matchedRuleId and optional variant. Missing keys return a null value and NOT_FOUND. The server client resolves these with caller defaults. Changes to environment or flag identity can reassign users.

| HTTP status     | Handling                                                              |
| --------------- | --------------------------------------------------------------------- |
| 400 / 413 / 415 | Fix schema, request size (64 KiB maximum) or media type               |
| 401             | Renew the session or replace an invalid key                           |
| 403 / 404       | Check Origin, permissions and resource scope                          |
| 409             | Reload and resolve a duplicate name or stale edit                     |
| 429             | Apply backoff and check the per-minute limits                         |
| 5xx             | Fall back within your latency budget and check sanitized runtime logs |

SDK analytics measure actual requests and recognized invalid contexts. Unknown names have no flag row to attribute. Retrying an evaluation can increase the recorded total.
