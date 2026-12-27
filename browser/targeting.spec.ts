import { test, expect } from "@playwright/test";
test("keeps historical segment membership across a restore and rejects stale versions", async ({
  request,
  baseURL,
}) => {
  const headers = { Origin: baseURL! };
  const path = "/api/v1/";
  const start = await request.post(path + "demo", { headers, data: {} });
  expect(start.status()).toBe(200);
  const read = async () => (await request.get(path + "workspace")).json();
  const w = await read();
  const root = path + "environments/" + w.envId + "/";
  const write = async (action: string, data: unknown, status = 200) => {
    const response = await request.post(root + action, { headers, data });
    const result = await response.json();
    expect(response.status(), result.error).toBe(status);
    return result;
  };
  const flag = w.flags.find((f: { key: string }) => f.key === "summer-sale");
  const group = {
    name: "Preview",
    conditions: [{ field: "country", op: "eq", value: "PL" }],
    include: [],
    exclude: [],
  };
  const segment = await write("segments", group);
  const config = {
    variants: [
      { name: "green", weight: 5000 },
      { name: "blue", weight: 5000 },
    ],
    enabled: true,
    defaultValue: false,
    rollout: 0,
    rules: [{ id: "early", conditions: [], segment: segment.id, value: true }],
  };
  const input = { flagId: flag.id, version: flag.version, config };
  const saved = await write("config", input);
  await write("config", input, 409);
  const evaluate = async () =>
    (
      await write("playground", {
        key: flag.key,
        context: { userId: "a", attributes: { country: "PL" } },
      })
    ).value;
  expect(await evaluate()).toBe(true);
  const audit = (await read()).audit[0].id;
  await write("segments", {
    ...group,
    id: segment.id,
    version: segment.version,
    exclude: ["a"],
  });
  expect(await evaluate()).toBe(false);
  await write("rollback", {
    flagId: flag.id,
    version: saved.version,
    auditId: audit,
  });
  expect(await evaluate()).toBe(true);
  const restored = await read();
  expect(
    restored.flags.find((f: { id: string }) => f.id === flag.id).config
      .variants,
  ).toEqual(config.variants);
  expect(restored.segments).toHaveLength(w.segments.length + 2);
  expect(restored.metrics).toHaveLength(0);
});
test("serves an interactive OpenAPI index without external assets", async ({
  page,
}) => {
  await page.goto("/reference");
  await page
    .getByRole("button", { name: "Expand operation", exact: true })
    .first()
    .click();
  await expect(page.locator(".swagger-ui .opblock").first()).toBeVisible();
  expect(await page.locator(".opblock").count()).toBeGreaterThanOrEqual(20);
});
