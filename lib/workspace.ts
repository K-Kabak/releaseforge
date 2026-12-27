import type { DB } from "./db";
import { access } from "./auth";
import { environment } from "./delivery";
export async function workspace(
  db: DB,
  user: string,
  org?: string,
  env?: string,
  page = 0,
) {
  const orgs = (
    await db.query(
      "SELECT o.id,o.name,m.role FROM orgs o JOIN members m ON m.org_id=o.id WHERE user_id=$1 ORDER BY o.name,o.id",
      [user],
    )
  ).rows;
  const orgId = org || orgs[0]?.id;
  if (!orgId)
    throw Object.assign(new Error("Workspace unavailable"), { status: 404 });
  const role = await access(db, user, orgId);
  const envs = (
    await db.query(
      `SELECT e.id,e.name,e.killed,p.name AS project,p.id AS project_id FROM projects p JOIN envs e ON p.id=e.project_id WHERE org_id=$1 ORDER BY p.name,e.name`,
      [orgId],
    )
  ).rows;
  const members = (
    await db.query(
      "SELECT u.email,m.role FROM members m JOIN users u ON m.user_id=u.id WHERE m.org_id=$1 ORDER BY u.email LIMIT 100",
      [orgId],
    )
  ).rows;
  const envId = env || envs[0]?.id;
  const base = { orgs, orgId, role, envs, members };
  if (!envId)
    return {
      ...base,
      envId: null,
      flags: [],
      segments: [],
      keys: [],
      audit: [],
      metrics: [],
    };
  const scope = await environment(db, user, envId);
  if (scope.org_id !== orgId)
    throw Object.assign(new Error("Invalid environment"), { status: 404 });
  const list = async (sql: string) => (await db.query(sql, [envId])).rows;
  const flags = await list(
    "SELECT f.id,f.key,f.description,f.tags,f.archived,c.config,c.version FROM flags f JOIN configs c ON c.flag_id=f.id WHERE c.env_id=$1 ORDER BY f.key LIMIT 500",
  );
  const segments = await list(
    "SELECT id,data,version FROM segments WHERE env_id=$1 ORDER BY data->>'name' LIMIT 100",
  );
  const keys =
    role === "OWNER" || role === "ADMIN"
      ? await list(
          "SELECT id,label,prefix,last_used,revoked_at FROM keys WHERE env_id=$1 ORDER BY revoked_at NULLS FIRST LIMIT 100",
        )
      : [];
  const audit = (
    await db.query(
      "SELECT a.id,a.action,a.flag_id,a.created_at,a.before_state,a.after_state,u.email FROM audit a JOIN users u ON u.id=a.actor WHERE a.env_id=$1 ORDER BY a.id DESC LIMIT 25 OFFSET $2",
      [envId, page * 25],
    )
  ).rows;
  const metrics = await list(
    "SELECT flag_id,result,sum(hits)::int AS count,date_trunc('day',hour) AS day FROM metrics WHERE env_id=$1 AND hour>=now()-interval '30 days' GROUP BY 1,2,4 ORDER BY day",
  );
  return { ...base, envId, flags, segments, keys, audit, metrics };
}
