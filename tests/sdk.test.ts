import { it, expect, vi } from "vitest";
import { ReleaseForge } from "@releaseforge/sdk";
const options = { baseUrl: "https://example.test", key: "test" };
const context = { userId: "alice" };
it("retries an unavailable gateway once and handles individual missing flags", async () => {
  const transport = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(
      Response.json({
        a: {
          value: false,
          version: 3,
          reason: "DISABLED",
          matchedRuleId: null,
        },
        b: { value: null, reason: "NOT_FOUND" },
      }),
    );
  const result = await new ReleaseForge({ ...options, transport }).batch(
    { a: true, b: true },
    context,
  );
  expect(transport).toHaveBeenCalledTimes(2);
  expect(result.a.value).toBe(false);
  expect(result.b.value).toBe(true);
});
it("uses a bounded timeout and avoids retry on rejected credentials", async () => {
  const transport = vi
    .fn()
    .mockResolvedValue(new Response(null, { status: 401 }));
  expect(
    await new ReleaseForge({ ...options, transport }).boolean(
      "a",
      context,
      true,
    ),
  ).toBe(true);
  expect(transport).toHaveBeenCalledTimes(1);
  const slow = new ReleaseForge({
    ...options,
    timeoutMs: 10,
    transport: (_, init) =>
      new Promise((_, reject) =>
        init?.signal?.addEventListener("abort", () => reject(new Error())),
      ),
  });
  expect((await slow.evaluate("a", context, false)).reason).toBe("TIMEOUT");
});
it("surfaces typed variants and falls back when a flag is disabled", async () => {
  const transport = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({
        a: {
          version: 2,
          value: true,
          matchedRuleId: null,
          reason: "ROLLOUT",
          variant: "blue",
        },
      }),
    )
    .mockResolvedValueOnce(
      Response.json({
        a: {
          version: 3,
          value: false,
          matchedRuleId: null,
          reason: "DISABLED",
          variant: null,
        },
      }),
    );
  const client = new ReleaseForge({ ...options, transport });
  expect(await client.variant("a", context, "base")).toBe("blue");
  expect(await client.variant("a", context, "base")).toBe("base");
});
