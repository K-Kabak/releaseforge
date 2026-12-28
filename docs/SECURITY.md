# Threat model and trust boundaries

The web origin manages account state. Backend API calls require an environment-specific token. Neither a client-provided organization nor a known flag ID establishes authority. Access is derived from current membership by joining through the parent project. The database enforces project identity on both sides of each configuration.

| Principal         | Allowed actions                                                                |
| ----------------- | ------------------------------------------------------------------------------ |
| VIEWER            | Read workspace, inspect history and evaluate in the playground                 |
| DEVELOPER         | Also create, target, archive, restore flags and edit segments                  |
| ADMIN             | Also manage lower roles, keys, projects, organization name and emergency stop  |
| OWNER             | Also promote administrators and owners and protect the final owner             |
| SDK               | Evaluate in the issuing environment                                            |
| Temporary visitor | Administer a private, expiring fixture without enrollment into permanent teams |

## Threats and mitigations

- **Session theft and CSRF.** Argon2id costs 19 MiB, two passes, one lane. Sessions use random 32-byte tokens, a digest in PostgreSQL and seven-day expiry. Password rotation invalidates every session. HttpOnly cookies use SameSite Lax and Secure on hosted HTTPS. Management POSTs check the exact origin. The JSON handoff exchange uses a random single-use code and no ambient authority.
- **Credential leaks.** Display SDK secrets once. Store digests and non-secret prefixes, revoke compromised keys, and replace the server environment before restarting clients. Never log headers, form contents, evaluation context, credentials or raw SQL errors. Store credentials stay inside HTTP-only cookies or server environment variables. The private-store credential is valid only for the demo environment.
- **Privilege escalation.** Membership updates lock the organization, check the current grant and forbid removal of the final owner. Configuration guards resolve both the project and user. Row locks serialize version checks. Runtime SQL uses bound parameters. Keep forge outside the exposed Data API schemas. The hosted runtime has no schema ownership.
- **XSS and origin confusion.** React text escaping, restricted navigation destinations, no object embedding, deny framing, JSON responses with nosniff, private no-store API responses. The Next bootstrap uses inline scripts. Keep user input out of scripts, HTML and redirect destinations.
- **Resource exhaustion.** Enforce request byte, rule, segment and batch limits. Fixed windows of 60 seconds allow 15 identity attempts per address, 300 console requests per address, 1200 evaluation requests per address and 600 requests per SDK key. Trust the edge platform IP only on Vercel. Local instances use a shared limit. Address quotas are charged before body parsing and survive handler rollback. The per-key counter runs within the evaluation transaction after environment, expiry and revocation checks. Unknown or revoked credentials consume only the address quota. A refused call at the per-key limit rolls back its increment and returns 429 until the window resets.
- **Privacy.** Hourly outcomes omit targeting payloads. Audit snapshots contain segment lists entered by administrators. Use opaque IDs and treat snapshots and membership emails as sensitive. Demo data expires after one hour. Maintenance removes expired data every ten minutes on the managed deployment.
- **Availability.** SQL timeouts, small pools, bounded SDK deadlines and caller-selected fallbacks protect application paths. The authorization and consistency policy requires a database read on each decision. Free services can pause or throttle. A partial failure after a commit requires re-reading state before retry.

## Known boundaries

Email ownership is not verified. Add only known registered accounts after confirming identity separately. Recovery by email and MFA are pending. Authenticated access to an organization currently covers all its projects. Public registration needs abuse monitoring before a high-traffic launch. Client timeout errors that never reach the API cannot be inferred from aggregate counters. No formal certification or independent penetration test has been performed.
