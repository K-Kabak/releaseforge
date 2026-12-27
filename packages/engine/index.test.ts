import { it, expect } from "vitest";
import {
  bucket,
  evaluate,
  configSchema,
  contextSchema,
  type Config,
} from "./index";
const ctx = contextSchema.parse({
  userId: "alice",
  attributes: { plan: "pro", age: 26 },
});
const base: Config = {
  enabled: true,
  defaultValue: false,
  rules: [],
  rollout: 0,
};
function run(c: Partial<Config>) {
  return evaluate("env", "flag", 1, { ...base, ...c }, {}, ctx);
}
it("keeps cohort assignment monotonic across instances", () => {
  for (let i = 0; i < 1000; i++) {
    const id = String(i);
    const b = bucket("env", "flag", id);
    expect(b).toBe(bucket("env", "flag", id));
    expect(b).toBeGreaterThanOrEqual(0);
    expect(b).toBeLessThan(10000);
    const decision = (rollout: number) =>
      evaluate(
        "env",
        "flag",
        2,
        { ...base, rollout },
        {},
        { ...ctx, userId: id },
      ).value;
    expect(decision(b)).toBe(false);
    expect(decision(b + 1)).toBe(true);
    expect(decision(10000)).toBe(true);
  }
  expect(bucket("env", "flag", "alice")).not.toBe(
    bucket("prod", "flag", "alice"),
  );
});
it("honors first match and rejects absent or mismatched attributes", () => {
  const rule = {
    id: "a",
    conditions: [{ field: "plan", op: "eq" as const, value: "pro" }],
    value: false,
  };
  expect(
    run({ rules: [rule, { ...rule, id: "b", value: true }], rollout: 10000 })
      .matchedRuleId,
  ).toBe("a");
  for (const field of ["missing", "age", "toString"]) {
    expect(
      run({
        rules: [{ ...rule, conditions: [{ field, op: "neq", value: "x" }] }],
      }).reason,
    ).toBe("DEFAULT");
  }
});
it("prioritizes shutdown and exclusion", () => {
  const config = {
    ...base,
    rules: [{ id: "a", conditions: [], segment: "s", value: true }],
  };
  const seg = {
    name: "beta",
    description: "",
    include: ["alice"],
    exclude: ["alice"],
    conditions: [],
  };
  expect(evaluate("env", "flag", 1, config, { s: seg }, ctx).value).toBe(false);
  expect(
    evaluate("env", "flag", 1, config, { s: { ...seg, exclude: [] } }, ctx)
      .value,
  ).toBe(true);
  expect(evaluate("env", "flag", 1, config, {}, ctx, true).reason).toBe(
    "KILL_SWITCH",
  );
  expect(run({ enabled: false, rollout: 10000 }).value).toBe(false);
  expect(run({ defaultValue: true }).value).toBe(true);
  expect(configSchema.safeParse({ ...base, rollout: 10001 }).success).toBe(
    false,
  );
});
it("assigns weighted variants independently from delivery and keeps existing users stable", () => {
  const variants = [
    { name: "control", weight: 7500 },
    { name: "candidate", weight: 2500 },
  ];
  const config = configSchema.parse({ ...base, rollout: 10000, variants });
  const seen = new Set<string | null>();
  for (let i = 0; i < 350; i++) {
    const user = { ...ctx, userId: String(i) };
    const full = evaluate("dev", "checkout", 3, config, {}, user);
    const half = evaluate(
      "dev",
      "checkout",
      2,
      { ...config, rollout: 5000 },
      {},
      user,
    );
    seen.add(full.variant);
    expect(full.variant).toBe(
      bucket("dev", "checkout:variant", user.userId) < 7500
        ? "control"
        : "candidate",
    );
    expect(half.variant).toBe(half.value ? full.variant : null);
  }
  expect(seen.size).toBe(2);
  expect(
    evaluate("dev", "checkout", 2, config, {}, ctx, true).variant,
  ).toBeNull();
  expect(
    configSchema.safeParse({ ...base, variants: [variants[0], variants[0]] })
      .success,
  ).toBe(false);
  expect(
    configSchema.safeParse({
      ...base,
      variants: [{ name: "one", weight: 45 }, variants[1]],
    }).success,
  ).toBe(false);
});
