import { hash, verify } from "@node-rs/argon2";
import { type DB, fail, one, digest, token, name, uuid } from "./db";
import { z } from "zod";
const email = z.string().trim().toLowerCase().email().max(254);
const roles = ["VIEWER", "DEVELOPER", "ADMIN", "OWNER"] as const;
export type Role = (typeof roles)[number];
export function requireRole(role: Role, min: Role) {
  if (roles.indexOf(role) < roles.indexOf(min))
    fail(403, "Insufficient permissions");
}
export async function access(
  db: DB,
  user: string,
  org: string,
  min: Role = "VIEWER",
) {
  const { role } = await one<{ role: Role }>(
    db,
    "SELECT role FROM members WHERE org_id=$1 AND user_id=$2 FOR SHARE",
    [org, user],
  );
  requireRole(role, min);
  return role;
}
export async function createOrg(db: DB, user: string, title: string) {
  const { id } = await one<{ id: string }>(
    db,
    "INSERT INTO orgs(name) VALUES($1) RETURNING id",
    [name.parse(title)],
  );
  await db.query("INSERT INTO members VALUES($1,$2,'OWNER')", [id, user]);
  return id;
}
export async function session(db: DB, user: string) {
  const secret = token();
  await db.query("INSERT INTO sessions VALUES($1,$2,now()+interval '7 days')", [
    digest(secret),
    user,
  ]);
  return secret;
}
export async function authenticate(db: DB, register: boolean, input: unknown) {
  const data = z
    .object({
      email,
      password: z.string().min(12).max(128),
      organization: name.optional(),
    })
    .parse(input);
  let id: string;
  if (register) {
    const password = await hash(data.password, {
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });
    id = (
      await one<{ id: string }>(
        db,
        "INSERT INTO users(email,password_hash) VALUES($1,$2) RETURNING id",
        [data.email, password],
      )
    ).id;
    await createOrg(db, id, data.organization || "My workspace");
  } else {
    const account = (
      await db.query(
        "SELECT id,password_hash FROM users WHERE email=$1 AND expires_at IS NULL FOR SHARE",
        [data.email],
      )
    ).rows[0];
    if (!account || !(await verify(account.password_hash, data.password)))
      fail(401, "Invalid email or password");
    id = account.id;
  }
  return session(db, id);
}
export async function identity(db: DB, secret: string) {
  const u = (
    await db.query<{ id: string; email: string; demo: boolean }>(
      `SELECT u.id,u.email,u.expires_at IS NOT NULL AS demo FROM users u JOIN sessions s ON s.user_id=u.id WHERE s.digest=$1 AND s.expires_at>now() AND (u.expires_at IS NULL OR u.expires_at>now())`,
      [digest(secret)],
    )
  ).rows[0];
  if (!u) fail(401, "Sign in required");
  return u;
}
export async function changeMember(
  db: DB,
  user: string,
  org: string,
  input: unknown,
) {
  const data = z
    .object({ email, role: z.enum([...roles, "REMOVE"]) })
    .parse(input);
  await one(db, "SELECT id FROM orgs WHERE id=$1 FOR UPDATE", [org]);
  const role = await access(db, user, org, "ADMIN");
  const target = await one<{ id: string; role: Role | null }>(
    db,
    "SELECT u.id,m.role FROM users u LEFT JOIN members m ON m.user_id=u.id AND m.org_id=$1 WHERE u.email=$2 AND u.expires_at IS NULL",
    [org, data.email],
  );
  if (
    role !== "OWNER" &&
    (["ADMIN", "OWNER"].includes(data.role) ||
      ["ADMIN", "OWNER"].includes(target.role || ""))
  )
    fail(403, "Owner required");
  if (
    target.role === "OWNER" &&
    data.role !== "OWNER" &&
    !(
      await db.query(
        "SELECT 1 FROM members WHERE org_id=$1 AND role='OWNER' AND user_id<>$2",
        [org, target.id],
      )
    ).rowCount
  )
    fail(409, "Keep at least one owner");
  if (data.role === "REMOVE")
    await db.query("DELETE FROM members WHERE org_id=$1 AND user_id=$2", [
      org,
      target.id,
    ]);
  else
    await db.query(
      "INSERT INTO members VALUES ($1,$2,$3) ON CONFLICT(org_id,user_id) DO UPDATE SET role=excluded.role",
      [org, uuid.parse(target.id), data.role],
    );
}
export async function rotatePassword(db: DB, id: string, input: unknown) {
  const password = z.string().min(12).max(128);
  const data = z.object({ current: password, next: password }).parse(input);
  const account = await one(
    db,
    "SELECT password_hash FROM users WHERE id=$1 AND expires_at IS NULL FOR UPDATE",
    [id],
  );
  if (!(await verify(account.password_hash, data.current)))
    fail(403, "Check your current password");
  if (data.current === data.next) fail(400, "Use a different password");
  const passwordHash = await hash(data.next, {
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });
  await db.query("UPDATE users SET password_hash=$1 WHERE id=$2", [
    passwordHash,
    id,
  ]);
  await db.query("DELETE FROM sessions WHERE user_id=$1", [id]);
}
