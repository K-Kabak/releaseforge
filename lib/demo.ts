import { type DB, one, token, digest, fail } from "./db";
import { createOrg, session } from "./auth";
import { change, project, environment } from "./delivery";
export async function demo(db: DB) {
  const { id } = await one<{ id: string }>(
    db,
    `INSERT INTO users(email,password_hash,expires_at) VALUES($1,'!',now()+interval '60 minutes') RETURNING id`,
    [token() + "@demo.invalid"],
  );
  const org = await createOrg(db, id, "Northstar Studio");
  const pid = await project(db, org, "Orbit Store");
  const envs = (
    await db.query(
      "SELECT id,name FROM envs WHERE project_id=$1 ORDER BY name",
      [pid],
    )
  ).rows;
  for (const [key, description, rollout] of [
    ["express-checkout", "One-step checkout for returning shoppers.", 5000],
    ["summer-sale", "Show the seasonal promotion.", 10000],
    ["smart-search", "Preview predictive product search.", 0],
    ["pro-perks", "Free delivery for Pro members.", 0],
  ] as const) {
    const flag = await change(db, id, envs[0].id, "flags", {
      key,
      description,
      tags: ["storefront"],
    });
    for (const env of envs) {
      const rules =
        key === "pro-perks"
          ? [
              {
                id: "paid",
                conditions: [{ field: "plan", op: "eq", value: "pro" }],
                value: true,
              },
            ]
          : [];
      await change(db, id, env.id, "config", {
        flagId: "id" in flag ? flag.id : fail(500, "Missing flag"),
        version: 1,
        config: {
          enabled: env.name !== "production",
          rollout,
          defaultValue: false,
          rules,
        },
      });
    }
  }
  return session(db, id);
}
export async function handoff(db: DB, user: string, env: string) {
  await environment(db, user, env, "ADMIN");
  const code = token();
  await db.query(
    "INSERT INTO handoffs VALUES($1,$2,$3,now()+interval '60 seconds')",
    [digest(code), user, env],
  );
  return code;
}
export async function redeem(db: DB, code: string) {
  const item = (
    await db.query(
      "DELETE FROM handoffs WHERE digest=$1 AND expires_at>now() RETURNING user_id,env_id",
      [digest(code)],
    )
  ).rows[0];
  if (!item) fail(401, "Expired demo link");
  await one(db, "SELECT id FROM users WHERE id=$1 AND expires_at>now()", [
    item.user_id,
  ]);
  const key = await change(db, item.user_id, item.env_id, "keys", {
    label: "Store preview",
  });
  return { secret: "secret" in key ? key.secret : fail(500, "Missing key") };
}
