import { it, expect, afterAll } from "vitest";
import { rotatePassword } from "../lib/auth";
import { pool, transaction, token, digest } from "../lib/db";
import { authenticate, identity, changeMember, requireRole } from "../lib/auth";
import { change, project, sdk } from "../lib/delivery";
import { workspace } from "../lib/workspace";
import { demo, handoff, redeem } from "../lib/demo";
afterAll(() => pool.end());
const end = new Error("Rollback test fixture");
async function fixture(work: Parameters<typeof transaction>[0]) {
  await expect(
    transaction(async (db) => {
      await work(db);
      throw end;
    }),
  ).rejects.toBe(end);
}
it("scopes sessions, organization access and configuration privileges", async () => {
  await fixture(async (db) => {
    const signup = async () => {
      const email = token().toLowerCase() + "@test.example";
      const password = token();
      const session = await authenticate(db, true, { email, password });
      const account = await identity(db, session);
      expect(
        (await identity(db, await authenticate(db, false, { email, password })))
          .id,
      ).toBe(account.id);
      return account;
    };
    const a = await signup(),
      b = await signup();
    const org = (await workspace(db, a.id)).orgId;
    await project(db, org, "Product");
    const env = (await workspace(db, a.id)).envId;
    await expect(workspace(db, b.id, org, env)).rejects.toMatchObject({
      status: 404,
    });
    await expect(
      change(db, b.id, env, "flags", { key: "test" }),
    ).rejects.toMatchObject({ status: 404 });
    await changeMember(db, a.id, org, { email: b.email, role: "VIEWER" });
    await expect(
      change(db, b.id, env, "flags", { key: "test" }),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      changeMember(db, a.id, org, { email: a.email, role: "REMOVE" }),
    ).rejects.toMatchObject({ status: 409 });
    for (const role of ["DEVELOPER", "ADMIN", "OWNER"] as const)
      expect(() => requireRole(role, "DEVELOPER")).not.toThrow();
    expect(() => requireRole("DEVELOPER", "ADMIN")).toThrow();
  });
});
it("exercises real keys, scoped configs, history, analytics, rollback and revocation", async () => {
  await fixture(async (db) => {
    const a = await identity(db, await demo(db));
    const b = await identity(db, await demo(db));
    const w = await workspace(db, a.id);
    const env = w.envId;
    const flag = w.flags.find((f: { key: string }) => f.key === "summer-sale");
    const code = await handoff(db, a.id, env);
    const { secret } = await redeem(db, code);
    await expect(redeem(db, code)).rejects.toMatchObject({ status: 401 });
    const input = { context: { userId: "alice" }, key: flag.key };
    const read = () => sdk(db, secret, input, false);
    await expect(
      sdk(db, secret, { key: flag.key, context: {} }, false),
    ).resolves.toMatchObject({ invalidContext: true });
    expect((await read()).value).toBe(true);
    await expect(
      change(db, b.id, env, "kill", { killed: true }),
    ).rejects.toMatchObject({ status: 404 });
    const save = {
      flagId: flag.id,
      version: flag.version,
      config: { ...flag.config, enabled: false },
    };
    await change(db, a.id, env, "config", save);
    await expect(change(db, a.id, env, "config", save)).rejects.toMatchObject({
      status: 409,
    });
    expect((await read()).value).toBe(false);
    const current = await workspace(db, a.id);
    const prior = current.audit.find(
      (x) =>
        x.flag_id === flag.id &&
        x.action === "CONFIG" &&
        x.after_state.config.enabled,
    );
    await change(db, a.id, env, "rollback", {
      flagId: flag.id,
      version: flag.version + 1,
      auditId: prior.id,
    });
    expect((await read()).value).toBe(true);
    await change(db, a.id, env, "kill", { killed: true });
    expect((await read()).reason).toBe("KILL_SWITCH");
    const prod = w.envs.find((e) => e.name === "production");
    const prodKey = await redeem(db, await handoff(db, a.id, prod.id));
    expect((await sdk(db, prodKey.secret, input, false)).reason).toBe(
      "DISABLED",
    );
    const last = await workspace(db, a.id);
    expect(
      last.metrics
        .filter((m) => m.result !== "error")
        .reduce((n, m) => n + m.count, 0),
    ).toBe(4);
    expect(last.metrics.find((m) => m.result === "error")?.count).toBe(1);
    await change(db, a.id, env, "revoke", { id: last.keys[0].id });
    await expect(read()).rejects.toMatchObject({ status: 401 });
  });
});
it("invalidates simultaneous sessions after a verified password change", async () => {
  await fixture(async (db) => {
    const email = token().toLowerCase() + "@test.example";
    const old = token();
    const first = await authenticate(db, true, { email, password: old });
    const second = await authenticate(db, false, { email, password: old });
    const user = await identity(db, first);
    const next = token();
    await expect(
      rotatePassword(db, user.id, { current: token(), next }),
    ).rejects.toMatchObject({ status: 403 });
    await rotatePassword(db, user.id, { current: old, next });
    for (const s of [first, second])
      await expect(identity(db, s)).rejects.toMatchObject({ status: 401 });
    expect(
      (
        await identity(
          db,
          await authenticate(db, false, { email, password: next }),
        )
      ).id,
    ).toBe(user.id);
  });
});
it("charges only authenticated evaluation keys and stops at the per-key budget", async () => {
  await fixture(async (db) => {
    const account = await identity(db, await demo(db));
    const { envId, flags } = await workspace(db, account.id);
    const { secret } = await redeem(db, await handoff(db, account.id, envId));
    const input = { key: flags[0].key, context: { userId: "visitor" } };
    const counter = async (key: string) =>
      (
        await db.query("SELECT hits FROM limits WHERE id=$1", [
          digest("key:" + key),
        ])
      ).rows[0]?.hits;
    const invalid = "rf_" + token();
    await expect(sdk(db, invalid, input, false)).rejects.toMatchObject({
      status: 401,
    });
    expect(await counter(invalid)).toBeUndefined();
    await sdk(db, secret, input, false);
    expect(await counter(secret)).toBe(1);
    await db.query("UPDATE limits SET hits=599 WHERE id=$1", [
      digest("key:" + secret),
    ]);
    await sdk(db, secret, input, false);
    expect(await counter(secret)).toBe(600);
    await expect(sdk(db, secret, input, false)).rejects.toMatchObject({
      status: 429,
    });
  });
});
