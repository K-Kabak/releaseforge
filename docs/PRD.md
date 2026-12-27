# Product brief

A release engineer should be able to enable a flag, target an audience, observe the result in another application and safely restore a configuration without deploying code.

| Persona           | Outcome                                | Acceptance                                                              |
| ----------------- | -------------------------------------- | ----------------------------------------------------------------------- |
| Developer         | Start a rollout and explain a decision | Stable user assignment, matched rule, version and reason visible        |
| Administrator     | Protect a production environment       | Disable delivery, issue or revoke a server key, inspect audit changes   |
| Viewer            | Diagnose a flag safely                 | Read settings and evaluate in a sandbox without production counts       |
| Owner             | Manage a workspace                     | Create projects, grant membership and retain at least one owner         |
| Portfolio visitor | Try a real integration                 | Private expiring workspace and server SDK decisions in a separate store |

## Priorities

The first release covers boolean decisions, ordered conditions, segments, percentage rollout, independent environments, weighted variants, real analytics, dashboard, keys, team management, restore and demo isolation. Performance targets are measured against a named runtime. Correctness gates are deterministic decisions, zero successful cross-organization reads or writes in negative fixtures, no key disclosure on subsequent reads and passing CI. The panel supports keyboard navigation, light and dark themes, responsive tables and clear conflict feedback.

The SDK is server-side. Flag targeting controls feature availability. Application services still check entitlements independently. Email recovery, external identity providers, billing, client-side secrets and global offline evaluation remain out of scope.
