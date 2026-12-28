import pg from "pg";
import { createHash, randomBytes } from "node:crypto";
import { z } from "zod";
function connection() {
  const uri = process.env.DATABASE_URL;
  const ca = process.env.DATABASE_CA;
  if (!ca || !uri) return { connectionString: uri };
  const url = new URL(uri);
  // pg parses sslmode after the supplied options and would discard the CA.
  url.searchParams.delete("sslmode");
  return { connectionString: url.href, ssl: { ca, rejectUnauthorized: true } };
}
export const pool = new pg.Pool({
  ...connection(),
  max: 4,
  connectionTimeoutMillis: 5000,
});
pool.on("error", () => console.error("Database connection interrupted"));
export type DB = pg.PoolClient;
export async function transaction<T>(work: (db: DB) => Promise<T>) {
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    await db.query("SET LOCAL statement_timeout = 6000");
    await db.query("SET LOCAL search_path=forge,pg_catalog");
    const value = await work(db);
    await db.query("COMMIT");
    return value;
  } catch (error) {
    await db.query("ROLLBACK");
    throw error;
  } finally {
    db.release();
  }
}
export function fail(status: number, message: string): never {
  throw Object.assign(new Error(message), { status });
}
export async function one<T extends pg.QueryResultRow>(
  db: DB,
  sql: string,
  params: unknown[] = [],
) {
  const row = (await db.query<T>(sql, params)).rows[0];
  if (!row) fail(404, "Resource not found");
  return row;
}
export const token = () => randomBytes(32).toString("base64url");
export const digest = (s: string) =>
  createHash("sha256").update(s).digest("hex");
export const uuid = z.string().uuid();
export const name = z.string().trim().min(1).max(80);
export async function limit(
  key: string,
  max: number,
  db: Pick<DB, "query"> = pool,
) {
  const { rows } = await db.query(
    `INSERT INTO forge.limits AS l VALUES ($1,1,now()+interval '1 minute') ON CONFLICT(id) DO UPDATE SET hits=CASE WHEN l.expires_at<=now() THEN 1 ELSE l.hits+1 END, expires_at=CASE WHEN l.expires_at<=now() THEN now()+interval '1 minute' ELSE l.expires_at END RETURNING hits`,
    [digest(key)],
  );
  if (rows[0].hits > max) fail(429, "Too many requests");
}
