import { createHash } from "node:crypto";
import { z } from "zod";
const scalar = z.union([z.string().max(512), z.number(), z.boolean()]);
const identifier = z.string().trim().min(1).max(128);
export const contextSchema = z.object({
  userId: identifier,
  attributes: z
    .record(identifier, scalar)
    .refine((a) => Object.keys(a).length <= 50)
    .default({}),
});
export type Context = z.output<typeof contextSchema>;
const condition = z
  .object({
    field: identifier,
    op: z.enum(["eq", "neq", "contains", "in", "notIn", "gt", "lt"]),
    value: z.union([scalar, z.array(scalar).min(1).max(100)]),
  })
  .refine(({ op, value }) => {
    if (op === "in" || op === "notIn")
      return (
        Array.isArray(value) && value.every((v) => typeof v === typeof value[0])
      );
    if (op === "gt" || op === "lt") return typeof value === "number";
    if (op === "contains") return typeof value === "string";
    return !Array.isArray(value);
  }, "Invalid operand");
export const segmentSchema = z.object({
  name: identifier,
  description: z.string().max(512).default(""),
  include: z.array(identifier).max(500),
  exclude: z.array(identifier).max(500),
  conditions: z.array(condition).max(20),
});
export const configSchema = z
  .object({
    enabled: z.boolean(),
    variants: z
      .array(
        z.object({
          name: z.string().regex(/^[a-z][a-z0-9._-]{0,40}$/),
          weight: z.number().int().min(1).max(10000),
        }),
      )
      .min(2)
      .max(10)
      .refine(
        (items) =>
          new Set(items.map((item) => item.name)).size === items.length &&
          items.reduce((total, item) => total + item.weight, 0) === 10000,
        "Use distinct names and weights totaling 100%",
      )
      .optional(),
    rollout: z.number().int().min(0).max(10000),
    defaultValue: z.boolean(),
    rules: z
      .array(
        z
          .object({
            id: identifier,
            conditions: z.array(condition).max(20),
            segment: z.string().uuid().optional(),
            value: z.boolean(),
          })
          .refine(
            (r) => r.conditions.length || r.segment,
            "Add a condition or segment",
          ),
      )
      .max(50),
  })
  .refine(
    (c) => new Set(c.rules.map((r) => r.id)).size === c.rules.length,
    "Duplicate rule",
  );
export type Config = z.infer<typeof configSchema>;
export type Segment = z.infer<typeof segmentSchema>;
export function bucket(environment: string, flag: string, user: string) {
  const hash = createHash("sha256")
    .update(JSON.stringify([environment, flag, user]))
    .digest();
  return Math.floor((hash.readUInt32BE(0) * 10000) / 2 ** 32);
}
function matches(conditions: Segment["conditions"], ctx: Context) {
  return conditions.every(({ field, op, value }) => {
    const actual =
      field === "userId"
        ? ctx.userId
        : Object.hasOwn(ctx.attributes, field)
          ? ctx.attributes[field]
          : undefined;
    if (actual === undefined) return false;
    if (Array.isArray(value)) {
      if (typeof actual !== typeof value[0]) return false;
      return value.includes(actual) === (op === "in");
    }
    if (typeof actual !== typeof value) return false;
    switch (op) {
      case "eq":
        return actual === value;
      case "neq":
        return actual !== value;
      case "contains":
        return (
          typeof actual === "string" &&
          typeof value === "string" &&
          actual.includes(value)
        );
      case "gt":
        return (
          typeof actual === "number" &&
          typeof value === "number" &&
          actual > value
        );
      case "lt":
        return (
          typeof actual === "number" &&
          typeof value === "number" &&
          actual < value
        );
      default:
        return false;
    }
  });
}
export function evaluate(
  environment: string,
  flag: string,
  version: number,
  config: Config,
  segments: Record<string, Segment>,
  ctx: Context,
  killed = false,
  archived = false,
) {
  const result = (
    value: boolean,
    reason: string,
    matchedRuleId: string | null = null,
  ) => {
    let variant: string | null = null;
    if (value && config.variants) {
      const position = bucket(environment, flag + ":variant", ctx.userId);
      let cutoff = 0;
      for (const item of config.variants) {
        cutoff += item.weight;
        if (position < cutoff) {
          variant = item.name;
          break;
        }
      }
    }
    return { value, reason, matchedRuleId, version, variant };
  };
  if (killed) return result(false, "KILL_SWITCH");
  if (archived) return result(false, "ARCHIVED");
  if (!config.enabled) return result(false, "DISABLED");
  for (const rule of config.rules) {
    if (rule.segment) {
      const s = segments[rule.segment];
      if (!s || s.exclude.includes(ctx.userId)) continue;
      if (
        !s.include.includes(ctx.userId) &&
        (!s.conditions.length || !matches(s.conditions, ctx))
      )
        continue;
    }
    if (matches(rule.conditions, ctx))
      return result(rule.value, "RULE", rule.id);
  }
  return bucket(environment, flag, ctx.userId) < config.rollout
    ? result(true, "ROLLOUT")
    : result(config.defaultValue, "DEFAULT");
}
