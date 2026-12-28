import { z } from "zod";
import { type DB, limit, fail, one, digest, token, name, uuid } from "./db";
import { access, requireRole, type Role } from "./auth";
import {
  contextSchema,
  configSchema,
  segmentSchema,
  evaluate,
  type Segment,
  type Config,
  type Context,
} from "@releaseforge/engine";
export const keySchema = z.string().regex(/^[a-z][a-z0-9._-]{0,62}$/);
const initial: Config = {
  enabled: false,
  rules: [],
  defaultValue: false,
  rollout: 0,
};
export async function project(db: DB, org: string, title: string) {
  const { id } = await one<{ id: string }>(
    db,
    "INSERT INTO projects(org_id,name) VALUES($1,$2) RETURNING id",
    [org, name.parse(title)],
  );
  await db.query(
    "INSERT INTO envs(project_id,name) SELECT $1,unnest(ARRAY['development','staging','production'])",
    [id],
  );
  return id;
}
export async function environment(
  db: DB,
  user: string,
  id: string,
  min: Role = "VIEWER",
) {
  const env = await one<{
    org_id: string;
    project_id: string;
    killed: boolean;
  }>(
    db,
    "SELECT p.org_id,e.project_id,e.killed FROM envs e JOIN projects p ON p.id=e.project_id WHERE e.id=$1",
    [id],
  );
  const role = await access(db, user, env.org_id, min);
  return { ...env, role };
}
export async function segments(db: DB, id: string) {
  const rows = (
    await db.query<{ id: string; data: Segment }>(
      "SELECT id,data FROM segments WHERE env_id=$1",
      [id],
    )
  ).rows;
  return Object.fromEntries(rows.map((s) => [s.id, s.data]));
}
async function audit(
  db: DB,
  env: string,
  user: string,
  action: string,
  flag: string | null,
  before: unknown,
  after: unknown,
) {
  await db.query(
    "INSERT INTO audit(env_id,actor,action,flag_id,before_state,after_state) VALUES($1,$2,$3,$4,$5,$6)",
    [env, user, action, flag, before, after],
  );
}
const metadata = z.object({
  description: z.string().max(512).default(""),
  tags: z.array(name).max(10).default([]),
});
export async function change(
  db: DB,
  user: string,
  id: string,
  action: string,
  data: Record<string, unknown>,
) {
  const { project_id: pid, role } = await environment(
    db,
    user,
    id,
    "DEVELOPER",
  );
  if (action === "flags") {
    const { key, description, tags } = metadata
      .extend({ key: keySchema })
      .parse(data);
    const flag = await one<{ id: string }>(
      db,
      "INSERT INTO flags(project_id,key,description,tags) VALUES($1,$2,$3,$4) RETURNING id",
      [pid, key, description, tags],
    );
    const envs = await db.query(
      "SELECT id FROM envs WHERE project_id=$1 ORDER BY id",
      [pid],
    );
    for (const env of envs.rows) {
      await db.query(
        "INSERT INTO configs(project_id,flag_id,env_id,config) VALUES($1,$2,$3,$4)",
        [pid, flag.id, env.id, initial],
      );
      await audit(db, env.id, user, "CREATE", flag.id, null, {
        version: 1,
        config: initial,
      });
    }
    return flag;
  }
  if (action === "config" || action === "rollback") {
    const flag = uuid.parse(data.flagId);
    const prev = await one<{ config: Config; version: number }>(
      db,
      "SELECT config,version FROM configs WHERE env_id=$1 AND flag_id=$2 FOR UPDATE",
      [id, flag],
    );
    if (prev.version !== data.version)
      fail(409, "Configuration changed. Refresh and retry.");
    let input = data.config;
    if (action === "rollback") {
      const saved = await one<{
        after_state: { config: Config; segments?: Record<string, Segment> };
      }>(
        db,
        "SELECT after_state FROM audit WHERE env_id=$1 AND flag_id=$2 AND action IN ('CREATE','CONFIG','ROLLBACK') AND id=$3",
        [
          id,
          flag,
          z
            .string()
            .regex(/^\d{1,18}$/)
            .parse(data.auditId),
        ],
      );
      input = saved.after_state.config;
      for (const [segmentId, snapshot] of Object.entries(
        saved.after_state.segments || {},
      )) {
        const current = await one(
          db,
          "SELECT data FROM segments WHERE env_id=$1 AND id=$2 FOR UPDATE",
          [id, segmentId],
        );
        if (JSON.stringify(current.data) !== JSON.stringify(snapshot)) {
          const clone = {
            ...snapshot,
            name:
              snapshot.name.slice(0, 55) +
              " (restored " +
              token().slice(0, 8) +
              ")",
          };
          const restored = await one(
            db,
            "INSERT INTO segments(env_id,data) VALUES($1,$2) RETURNING id",
            [id, clone],
          );
          for (const rule of saved.after_state.config.rules)
            if (rule.segment === segmentId) rule.segment = restored.id;
        }
      }
    }
    const config = configSchema.parse(input);
    const all = await segments(db, id);
    const refs: Record<string, Segment> = {};
    for (const rule of config.rules)
      if (rule.segment) {
        if (!all[rule.segment]) fail(400, "Unknown segment");
        refs[rule.segment] = all[rule.segment];
      }
    const next = { version: prev.version + 1, config };
    await db.query(
      "UPDATE configs SET config=$3,version=$4 WHERE env_id=$1 AND flag_id=$2",
      [id, flag, config, next.version],
    );
    await audit(db, id, user, action.toUpperCase(), flag, prev, {
      ...next,
      segments: refs,
    });
    return next;
  }
  if (action === "segments") {
    const segment = segmentSchema.parse(data);
    const before = data.id
      ? await one(
          db,
          "SELECT id,data,version FROM segments WHERE id=$1 AND env_id=$2 FOR UPDATE",
          [uuid.parse(data.id), id],
        )
      : null;
    if (before && before.version !== data.version) fail(409, "Segment changed");
    const after = before
      ? await one(
          db,
          "UPDATE segments SET data=$2,version=version+1 WHERE id=$1 AND env_id=$3 RETURNING id,data,version",
          [before.id, segment, id],
        )
      : await one(
          db,
          "INSERT INTO segments(env_id,data) VALUES($1,$2) RETURNING id,data,version",
          [id, segment],
        );
    await audit(db, id, user, "SEGMENT", null, before, after);
    return after;
  }
  if (action === "metadata") {
    const flag = uuid.parse(data.flagId);
    const meta = metadata.extend({ archived: z.boolean() }).parse(data);
    const before = await one(
      db,
      "SELECT description,tags,archived FROM flags WHERE id=$1 AND project_id=$2 FOR UPDATE",
      [flag, pid],
    );
    await db.query(
      "UPDATE flags SET description=$3,tags=$4,archived=$5 WHERE id=$1 AND project_id=$2",
      [flag, pid, meta.description, meta.tags, meta.archived],
    );
    const envs = await db.query("SELECT id FROM envs WHERE project_id=$1", [
      pid,
    ]);
    for (const env of envs.rows)
      await audit(db, env.id, user, "METADATA", flag, before, meta);
    return meta;
  }
  requireRole(role, "ADMIN");
  if (action === "kill") {
    const killed = z.boolean().parse(data.killed);
    const before = await one(
      db,
      "SELECT killed FROM envs WHERE id=$1 FOR UPDATE",
      [id],
    );
    await db.query("UPDATE envs SET killed=$2 WHERE id=$1", [id, killed]);
    await audit(db, id, user, "KILL", null, before, { killed });
    return { killed };
  }
  if (action === "keys") {
    const secret = "rf_" + token();
    const key = await one(
      db,
      "INSERT INTO keys(env_id,label,digest,prefix) VALUES($1,$2,$3,$4) RETURNING id,label,prefix",
      [id, name.parse(data.label), digest(secret), secret.slice(0, 10)],
    );
    await audit(db, id, user, "ISSUE_KEY", null, null, key);
    return { ...key, secret };
  }
  if (action === "revoke") {
    const revoked = await one(
      db,
      "UPDATE keys SET revoked_at=now() WHERE id=$1 AND env_id=$2 AND revoked_at IS NULL RETURNING id,label,prefix",
      [uuid.parse(data.id), id],
    );
    await audit(db, id, user, "REVOKE_KEY", null, revoked, null);
    return revoked;
  }
  fail(404, "Unknown operation");
}
export async function decide(
  db: DB,
  id: string,
  keys: string[],
  context: Context,
  track: boolean,
) {
  const rows = await db.query<{
    id: string;
    key: string;
    archived: boolean;
    killed: boolean;
    version: number;
    config: Config;
    segments: Record<string, Segment>;
  }>(
    `SELECT f.id,f.key,f.archived,e.killed,c.config,c.version,
(SELECT coalesce(jsonb_object_agg(s.id,s.data),'{}') FROM segments s WHERE s.env_id=e.id) segments
FROM configs c JOIN flags f ON f.id=c.flag_id JOIN envs e ON c.env_id=e.id
WHERE c.env_id=$1 AND f.key=ANY($2::text[]) ORDER BY f.id`,
    [id, keys],
  );
  const results = new Map<string, ReturnType<typeof evaluate>>();
  for (const row of rows.rows) {
    const result = evaluate(
      id,
      row.id,
      row.version,
      row.config,
      row.segments,
      context,
      row.killed,
      row.archived,
    );
    results.set(row.key, result);
    if (track)
      await db.query(
        "INSERT INTO metrics AS m(env_id,flag_id,result) VALUES($1,$2,$3) ON CONFLICT(env_id,flag_id,hour,result) DO UPDATE SET hits=m.hits+1",
        [
          id,
          row.id,
          result.variant ? "variant:" + result.variant : String(result.value),
        ],
      );
  }
  return Object.fromEntries(
    keys.map((k) => [
      k,
      results.get(k) ?? {
        reason: "NOT_FOUND",
        variant: null,
        value: null,
        version: null,
        matchedRuleId: null,
      },
    ]),
  );
}
export async function sdk(
  db: DB,
  secret: string,
  data: unknown,
  batch: boolean,
) {
  const key = (
    await db.query(
      `SELECT k.id,k.env_id FROM keys k JOIN envs e ON e.id=k.env_id JOIN projects p ON e.project_id=p.id
WHERE k.digest=$1 AND k.revoked_at IS NULL AND EXISTS (SELECT 1 FROM members m JOIN users u ON u.id=m.user_id WHERE m.org_id=p.org_id AND (u.expires_at IS NULL OR u.expires_at>now())) FOR UPDATE OF k`,
      [digest(secret)],
    )
  ).rows[0];
  if (!key) fail(401, "Invalid key");
  // Charge the verified credential on its existing transaction, after tenant and revocation checks.
  await limit("key:" + secret, 600, db);
  const parsed = contextSchema.safeParse(
    z.object({ context: z.unknown() }).parse(data).context,
  );
  const keys = batch
    ? z.object({ keys: z.array(keySchema).min(1).max(50) }).parse(data).keys
    : [z.object({ key: keySchema }).parse(data).key];
  if (!parsed.success) {
    await db.query(
      `INSERT INTO metrics AS m(env_id,flag_id,result)
    SELECT c.env_id,c.flag_id,'error' FROM configs c JOIN flags f ON c.flag_id=f.id
    WHERE c.env_id=$1 AND f.key=ANY($2::text[]) ORDER BY f.id
    ON CONFLICT(env_id,flag_id,hour,result) DO UPDATE SET hits=m.hits+1`,
      [key.env_id, keys],
    );
    return { invalidContext: true, value: null, reason: "INVALID_CONTEXT" };
  }
  const results = await decide(db, key.env_id, keys, parsed.data, true);
  await db.query(
    "UPDATE keys SET last_used=now() WHERE id=$1 AND (last_used IS NULL OR last_used<now()-interval '1 minute')",
    [key.id],
  );
  return batch ? results : results[keys[0]];
}
