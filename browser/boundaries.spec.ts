import { test, expect } from "@playwright/test";
test("isolates session and SDK credentials, records invalid context and denies revoked keys", async ({
  request,
  baseURL,
}) => {
  const headers = { Origin: baseURL! };
  const path = "/api/v1/";
  expect(
    (
      await request.post(path + "demo", {
        headers: { Origin: "https://example.invalid" },
        data: {},
      })
    ).status(),
  ).toBe(403);
  expect((await request.post(path + "demo", { headers, data: {} })).ok()).toBe(
    true,
  );
  const state = await (await request.get(path + "workspace")).json();
  const root = path + "environments/" + state.envId + "/";
  const key = "summer-sale";
  const value = { key, context: { userId: "browser" } };
  expect(
    (await request.post(path + "evaluate", { data: value })).status(),
  ).toBe(401);
  const issued = await request.post(root + "keys", {
    headers,
    data: { label: "Test fixture" },
  });
  expect(issued.status()).toBe(200);
  const { secret, id } = await issued.json();
  expect(typeof secret).toBe("string");
  const evaluate = (data: unknown) =>
    request.post(path + "evaluate", {
      headers: { Authorization: "Bearer " + secret },
      data,
    });
  const ok = await evaluate(value);
  expect(ok.status()).toBe(200);
  expect((await ok.json()).value).toBe(true);
  expect((await evaluate({ key, context: {} })).status()).toBe(400);
  const after = await request.get(path + "workspace");
  expect((await after.text()).includes(secret)).toBe(false);
  expect(
    (await after.json()).metrics.some(
      (m: { result: string }) => m.result === "error",
    ),
  ).toBe(true);
  expect(
    (await request.post(root + "revoke", { headers, data: { id } })).ok(),
  ).toBe(true);
  expect((await evaluate(value)).status()).toBe(401);
});
