# Architecture

The management app owns a versioned REST API. Only the API has database privileges. Every request runs with an explicit authorization context. Workspace reads require membership, follow a project to an organization and validate the selected environment against that organization. Clients can supply identifiers but cannot supply a trusted role. Composite foreign keys reject cross-project configurations independently of routing.

## Decision contract

1. Validate up to 50 keys, a nonempty string user identifier and up to 50 scalar attributes. A missing key produces a null value and a client fallback. An environment emergency stop, archive, or disabled flag returns false before targeting.
2. Inspect rules in order. Segment exclusion wins. Explicit inclusion or matching all nonempty segment conditions qualifies a member. Every additional rule condition must match. Missing fields and wrong operand types fail the condition, including negative comparisons. Strings are case sensitive. The first matching rule supplies its boolean and ID.
3. Compute SHA-256 over UTF-8 JSON.stringify([environmentUUID, flagUUID, userId]). Interpret bytes 0–3 as unsigned big-endian and compute floor(word × 10000 / 4294967296). Buckets below rollout serve true. Others use defaultValue. The threshold is an integer from 0 to 10000. At 0% a rule or true default can still return true.
4. If true and a weighted split exists, bucket again with the flag UUID suffixed by `:variant`. Pick the first cumulative weight strictly above that bucket. Two to ten distinct named weights total 10000. The split is independent of rollout. Changing weights or their order may reassign variants.
5. The SDK returns caller defaults on transport failures. The engine is shared by the console and evaluation service. Playground requests do not record SDK metrics.

## Consistency

PostgreSQL is the source of truth. No client polling cache or Redis configuration cache is present. A newly started evaluation after commit reads the updated configuration from the writer. An in-flight query can finish using the previous version. A kill switch cannot override an offline client's explicitly chosen fallback. Application instances do not share targeting context.

Configuration writes lock the row and compare the expected version. Audit and mutation share a transaction. Restoring an old configuration creates a new revision. Changed referenced segments are cloned from the saved snapshot for that flag. A restore does not change all other flags using the current segment. Audit events identify the actor and environment.
