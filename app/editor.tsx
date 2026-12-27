import { useState } from "react";
import type { Config, Segment } from "@releaseforge/engine";
import { type Data, type Flag, type Save, field, split } from "./client";
type Conditions = Segment["conditions"];
function ConditionsEditor({
  items,
  update,
}: {
  items: Conditions;
  update: (value: Conditions) => void;
}) {
  return (
    <div>
      {items.map((c, i) => {
        function set(patch: Partial<Conditions[number]>) {
          update(
            items.map((item, n) => (i === n ? { ...item, ...patch } : item)),
          );
        }
        return (
          <div className="condition" key={i}>
            <input
              required
              aria-label="Attribute"
              placeholder="plan"
              value={c.field}
              onChange={(e) => set({ field: e.target.value })}
            />
            <select
              aria-label="Operator"
              value={c.op}
              onChange={(e) => {
                const op = e.target.value as typeof c.op;
                set({
                  op,
                  value: ["gt", "lt"].includes(op)
                    ? 0
                    : ["in", "notIn"].includes(op)
                      ? []
                      : "",
                });
              }}
            >
              {["eq", "neq", "contains", "in", "notIn", "gt", "lt"].map(
                (op) => (
                  <option key={op}>{op}</option>
                ),
              )}
            </select>
            <input
              key={c.op}
              aria-label="Operand"
              required
              defaultValue={
                Array.isArray(c.value) ? c.value.join(", ") : String(c.value)
              }
              placeholder="pro"
              onChange={(e) => {
                const val = e.target.value;
                const scalar = (s: string) =>
                  s === "true"
                    ? true
                    : s === "false"
                      ? false
                      : /^-?\d+(\.\d+)?$/.test(s)
                        ? Number(s)
                        : s;
                set({
                  value: Array.isArray(c.value)
                    ? split(val).map(scalar)
                    : c.op === "contains"
                      ? val
                      : scalar(val),
                });
              }}
            />
            <button
              type="button"
              onClick={() => update(items.filter((_, n) => n !== i))}
            >
              Remove
            </button>
          </div>
        );
      })}
      <button
        type="button"
        onClick={() =>
          update([...items, { field: "plan", op: "eq", value: "pro" }])
        }
      >
        + Add condition
      </button>
    </div>
  );
}
export function FlagEditor({
  flag,
  data,
  save,
  edit,
}: {
  flag: Flag;
  data: Data;
  save: Save;
  edit: boolean;
}) {
  const [config, set] = useState<Config>(flag.config);
  const update = (p: Partial<Config>) => set({ ...config, ...p });
  return (
    <div className="split">
      <form
        className="panel stack"
        onSubmit={(e) => {
          e.preventDefault();
          void save("config", {
            flagId: flag.id,
            version: flag.version,
            config,
          });
        }}
      >
        <div className="row">
          <h2>Delivery · v{flag.version}</h2>
          <label className="inline">
            <input
              type="checkbox"
              checked={config.enabled}
              disabled={!edit}
              onChange={(e) => update({ enabled: e.target.checked })}
            />
            Enabled
          </label>
        </div>
        <fieldset disabled={!edit} className="stack">
          <h3>Targeting rules</h3>
          <p>First match wins. Conditions within a rule must all match.</p>
          {config.rules.map((rule, i) => {
            const apply = (part: Partial<typeof rule>) =>
              update({
                rules: config.rules.map((r, j) =>
                  i === j ? { ...r, ...part } : r,
                ),
              });
            return (
              <fieldset key={rule.id} className="inset stack">
                <legend>Rule {i + 1}</legend>
                <div className="row">
                  <select
                    aria-label="Segment"
                    value={rule.segment || ""}
                    onChange={(e) =>
                      apply({ segment: e.target.value || undefined })
                    }
                  >
                    <option value="">All users</option>
                    {data.segments.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.data.name}
                      </option>
                    ))}
                  </select>
                  <label className="inline">
                    Serve
                    <select
                      value={String(rule.value)}
                      onChange={(e) =>
                        apply({ value: e.target.value === "true" })
                      }
                    >
                      <option>true</option>
                      <option>false</option>
                    </select>
                  </label>
                </div>
                <ConditionsEditor
                  items={rule.conditions}
                  update={(conditions) => apply({ conditions })}
                />
                <div className="actions">
                  {i > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        const rules = [...config.rules];
                        rules.splice(i, 1);
                        rules.splice(i - 1, 0, rule);
                        update({ rules });
                      }}
                    >
                      Move up
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      update({
                        rules: config.rules.filter((r) => r.id !== rule.id),
                      })
                    }
                  >
                    Remove rule
                  </button>
                </div>
              </fieldset>
            );
          })}
          <button
            type="button"
            onClick={() =>
              update({
                rules: [
                  ...config.rules,
                  {
                    id: crypto.randomUUID(),
                    conditions: [{ field: "plan", op: "eq", value: "pro" }],
                    value: true,
                  },
                ],
              })
            }
          >
            + Add rule
          </button>
          <hr />
          <div className="row">
            <h3>Percentage rollout</h3>
            <strong>{config.rollout / 100}%</strong>
          </div>
          <input
            aria-label="Rollout percentage"
            type="range"
            min="0"
            max="10000"
            value={config.rollout}
            onChange={(e) => update({ rollout: Number(e.target.value) })}
          />
          <label className="inline">
            <input
              type="checkbox"
              checked={config.defaultValue}
              onChange={(e) => update({ defaultValue: e.target.checked })}
            />
            Return true outside the rollout
          </label>
          <hr />
          <div className="row">
            <h3>Variants</h3>
            <label className="inline">
              <input
                type="checkbox"
                checked={!!config.variants}
                onChange={(e) =>
                  update({
                    variants: e.target.checked
                      ? [
                          { name: "control", weight: 5000 },
                          { name: "treatment", weight: 5000 },
                        ]
                      : undefined,
                  })
                }
              />
              Split true results
            </label>
          </div>
          {config.variants && (
            <div className="stack">
              <p>
                Only users served true receive a variant. Use lowercase names
                and weights totaling 100%.
              </p>
              {config.variants.map((v, i) => {
                const change = (part: Partial<typeof v>) =>
                  update({
                    variants: config.variants?.map((row, j) =>
                      i === j ? { ...row, ...part } : row,
                    ),
                  });
                return (
                  <div className="actions" key={i}>
                    <label>
                      Variant name
                      <input
                        required
                        value={v.name}
                        pattern="[a-z][a-z0-9._\\-]{0,40}"
                        onChange={(e) => change({ name: e.target.value })}
                      />
                    </label>
                    <label>
                      Weight %
                      <input
                        required
                        type="number"
                        step=".01"
                        min=".01"
                        max="100"
                        value={v.weight / 100}
                        onChange={(e) =>
                          change({
                            weight: Math.round(Number(e.target.value) * 100),
                          })
                        }
                      />
                    </label>
                    {(config.variants?.length ?? 0) > 2 && (
                      <button
                        type="button"
                        onClick={() =>
                          update({
                            variants: config.variants?.filter(
                              (_, j) => i !== j,
                            ),
                          })
                        }
                      >
                        Remove
                      </button>
                    )}
                  </div>
                );
              })}
              <div className="row">
                <strong>
                  Total ·{" "}
                  {config.variants.reduce((total, x) => total + x.weight, 0) /
                    100}
                  %
                </strong>
                {config.variants.length < 10 && (
                  <button
                    type="button"
                    onClick={() =>
                      update({
                        variants: [
                          ...(config.variants || []),
                          {
                            name: "variant-" + (config.variants!.length + 1),
                            weight: 1000,
                          },
                        ],
                      })
                    }
                  >
                    Add variant
                  </button>
                )}
              </div>
            </div>
          )}
          {edit && <button className="primary">Save configuration</button>}
        </fieldset>
      </form>
      <form
        className="panel stack"
        onSubmit={(e) => {
          e.preventDefault();
          const f = e.currentTarget;
          void save("metadata", {
            flagId: flag.id,
            description: field(f, "description"),
            tags: split(field(f, "tags")),
            archived: new FormData(f).has("archived"),
          });
        }}
      >
        <h2>Project metadata</h2>
        <p>Shared across environments</p>
        <fieldset disabled={!edit} className="stack">
          <label>
            Description
            <textarea name="description" defaultValue={flag.description} />
          </label>
          <label>
            Tags
            <input name="tags" defaultValue={flag.tags.join(", ")} />
          </label>
          <label className="inline">
            <input
              name="archived"
              type="checkbox"
              defaultChecked={flag.archived}
            />
            Archive in all environments
          </label>
          {edit && <button>Save metadata</button>}
        </fieldset>
      </form>
    </div>
  );
}
export function Segments({
  data,
  save,
  edit,
}: {
  data: Data;
  save: Save;
  edit: boolean;
}) {
  const [id, select] = useState("");
  const item = data.segments.find((s) => s.id === id);
  const [conditions, set] = useState<Conditions>([]);
  return (
    <div className="split">
      <div className="stack">
        {data.segments.map((s) => (
          <button
            key={s.id}
            className="row"
            onClick={() => {
              select(s.id);
              set(s.data.conditions);
            }}
          >
            {s.data.name}
            <code>v{s.version}</code>
          </button>
        ))}
        {edit && (
          <button
            onClick={() => {
              select("");
              set([]);
            }}
          >
            + New segment
          </button>
        )}
      </div>
      {(edit || item) && (
        <form
          key={id}
          className="panel stack"
          onSubmit={async (e) => {
            e.preventDefault();
            const f = e.currentTarget;
            if (
              await save("segments", {
                id: item?.id,
                version: item?.version,
                name: field(f, "name"),
                description: field(f, "description"),
                include: split(field(f, "include")),
                exclude: split(field(f, "exclude")),
                conditions,
              })
            ) {
              select("");
              set([]);
              f.reset();
            }
          }}
        >
          <h2>{item ? "Edit segment" : "Create segment"}</h2>
          <fieldset disabled={!edit} className="stack">
            {(["name", "description", "include", "exclude"] as const).map(
              (key) => (
                <label key={key}>
                  {key}
                  {["include", "exclude"].includes(key)
                    ? " · comma-separated IDs"
                    : ""}
                  <input
                    name={key}
                    required={key === "name"}
                    defaultValue={String(item?.data[key] || "")}
                  />
                </label>
              ),
            )}
            <ConditionsEditor items={conditions} update={set} />
            {edit && <button className="primary">Save segment</button>}
          </fieldset>
        </form>
      )}
    </div>
  );
}
