import { performance } from "node:perf_hooks";
import assert from "node:assert/strict";
const origin = "http://localhost:3000";
const base = origin + "/api/v1/";
const session = await fetch(base + "demo", {
  method: "POST",
  headers: { origin, "Content-Type": "application/json" },
  body: "{}",
});
assert.equal(session.status, 200);
const headers = {
  origin,
  cookie: session.headers.get("set-cookie").split(";")[0],
  "Content-Type": "application/json",
};
const context = await (await fetch(base + "workspace", { headers })).json();
const root = base + "environments/" + context.envId + "/";
const { secret, id } = await (
  await fetch(root + "keys", {
    headers,
    method: "POST",
    body: JSON.stringify({ label: "Local measurement" }),
  })
).json();
assert.ok(id);
const times = [];
try {
  for (let n = 0; n < 110; n++) {
    const start = performance.now();
    const result = await fetch(base + "evaluate", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + secret,
      },
      body: JSON.stringify({
        key: context.flags[0].key,
        context: { userId: String(n) },
      }),
    });
    assert.equal(result.status, 200);
    assert.equal(typeof (await result.json()).value, "boolean");
    if (n >= 10) times.push(performance.now() - start);
  }
  times.sort((a, b) => a - b);
  console.log({
    node: process.version,
    platform: process.platform,
    n: times.length,
    p50Ms: times[49].toFixed(2),
    p95Ms: times[94].toFixed(2),
  });
} finally {
  const revoke = await fetch(root + "revoke", {
    method: "POST",
    headers,
    body: JSON.stringify({ id }),
  });
  assert.equal(revoke.status, 200);
}
