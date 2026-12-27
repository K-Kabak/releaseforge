import { useState } from "react";
import { api, type Data, type Save, field } from "./client";
export function Playground({ data }: { data: Data }) {
  const [output, set] = useState("");
  return (
    <div className="split">
      <form
        className="panel stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = e.currentTarget;
          try {
            const result = await api(
              "environments/" + data.envId + "/playground",
              {
                key: field(f, "key"),
                context: {
                  userId: field(f, "userId"),
                  attributes: JSON.parse(field(f, "attributes")),
                },
              },
            );
            set(JSON.stringify(result, null, 2));
          } catch (e) {
            set(e instanceof Error ? e.message : "Evaluation failed");
          }
        }}
      >
        <h2>Evaluation context</h2>
        <label>
          Flag
          <select name="key" required>
            {data.flags.map((f) => (
              <option key={f.id}>{f.key}</option>
            ))}
          </select>
        </label>
        <label>
          User ID
          <input required name="userId" defaultValue="alice" />
        </label>
        <label>
          Attributes · JSON
          <textarea
            name="attributes"
            rows={6}
            defaultValue={'{"plan":"pro","country":"PL"}'}
          />
        </label>
        <button disabled={!data.flags.length} className="primary">
          Evaluate flag
        </button>
      </form>
      <section className="panel">
        <h2>Decision trace</h2>
        <p>
          Uses the current configuration. Sandbox evaluations are excluded from
          analytics.
        </p>
        <pre aria-live="polite">{output || "Waiting for context"}</pre>
      </section>
    </div>
  );
}
export function Analytics({ data }: { data: Data }) {
  const [flag, set] = useState("");
  const metrics = data.metrics.filter((m) => !flag || m.flag_id === flag);
  const [today] = useState(() => Date.now());
  const days = Array.from({ length: 30 }, (_, i) =>
    new Date(today - (29 - i) * 86400000).toISOString().slice(0, 10),
  );
  const sum = (list: Data["metrics"]) => list.reduce((n, m) => n + m.count, 0);
  const variants = new Map<string, number>();
  for (const row of metrics) {
    if (!row.result.startsWith("variant:")) continue;
    const key =
      (data.flags.find((f) => f.id === row.flag_id)?.key || row.flag_id) +
      " / " +
      row.result.slice(8);
    variants.set(key, (variants.get(key) || 0) + row.count);
  }
  const counts = days.map((day) =>
    sum(metrics.filter((m) => m.day.startsWith(day))),
  );
  const max = Math.max(1, ...counts);
  return (
    <section className="panel stack">
      <div className="row">
        <h2>Last 30 days · UTC</h2>
        <select
          aria-label="Flag filter"
          value={flag}
          onChange={(e) => set(e.target.value)}
        >
          <option value="">All flags</option>
          {data.flags.map((f) => (
            <option key={f.id} value={f.id}>
              {f.key}
            </option>
          ))}
        </select>
      </div>
      <div className="stats">
        {["Total", "true", "false", "error"].map((r) => (
          <div key={r}>
            {r === "Total"
              ? "Evaluations"
              : r === "true"
                ? "Served true"
                : r === "error"
                  ? "Invalid context"
                  : "Served false"}
            <b>
              {sum(
                metrics.filter(
                  (m) =>
                    r === "Total" ||
                    m.result === r ||
                    (r === "true" && m.result.startsWith("variant:")),
                ),
              )}
            </b>
          </div>
        ))}
      </div>
      {variants.size > 0 && (
        <div>
          <h3>Variant distribution</h3>
          {Array.from(variants, ([key, count]) => (
            <div className="row line" key={key}>
              <code>{key}</code>
              <b>{count}</b>
            </div>
          ))}
        </div>
      )}
      {metrics.length ? (
        <>
          <div className="bars">
            {counts.map((n, i) => (
              <div
                key={days[i]}
                tabIndex={0}
                aria-label={days[i] + ": " + n}
                style={{ height: Math.max((n / max) * 100, 1) + "%" }}
              >
                <span>
                  {days[i]} · {n}
                </span>
              </div>
            ))}
          </div>
          <div className="row">
            <small>{days[0]}</small>
            <small>Today</small>
          </div>
        </>
      ) : (
        <p>No SDK evaluations yet. Connect a server or open the demo store.</p>
      )}
    </section>
  );
}
export function Audit({
  data,
  save,
  page,
  edit,
  link,
}: {
  data: Data;
  save: Save;
  page: number;
  edit: boolean;
  link: (s: string) => string;
}) {
  return (
    <section className="panel">
      {!data.audit.length && <p>No changes on this page.</p>}
      {data.audit.map((entry) => {
        const flag = data.flags.find((f) => f.id === entry.flag_id);
        return (
          <details key={entry.id}>
            <summary>
              <strong>{entry.action}</strong> {flag?.key} ·{" "}
              {data.user.demo ? "Demo visitor" : entry.email} ·{" "}
              {new Date(entry.created_at).toLocaleString()}
            </summary>
            <div className="split">
              <pre>
                Before{String.fromCharCode(10)}
                {JSON.stringify(entry.before_state, null, 2)}
              </pre>
              <pre>
                After{String.fromCharCode(10)}
                {JSON.stringify(entry.after_state, null, 2)}
              </pre>
            </div>
            {edit &&
              flag &&
              ["CREATE", "CONFIG", "ROLLBACK"].includes(entry.action) && (
                <button
                  onClick={() => {
                    if (confirm("Restore this configuration as a new version?"))
                      void save("rollback", {
                        flagId: flag.id,
                        version: flag.version,
                        auditId: entry.id,
                      });
                  }}
                >
                  Restore this version
                </button>
              )}
          </details>
        );
      })}
      <div className="row">
        {page > 0 && (
          <a href={link("audit") + "&page=" + (page - 1)}>Newer changes</a>
        )}
        {data.audit.length === 25 && (
          <a href={link("audit") + "&page=" + (page + 1)}>Older changes</a>
        )}
      </div>
    </section>
  );
}
