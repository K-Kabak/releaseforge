import { existsSync } from "node:fs";
import { test, expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
const shot = async (p: Page, name: string) => {
  await p.evaluate(() => document.fonts.ready);
  await expect(p.locator("body")).toBeVisible();
  if (
    process.env.CAPTURE === "1" &&
    !existsSync("docs/screenshots/" + name + ".jpg")
  )
    await p.screenshot({
      path: "docs/screenshots/" + name + ".jpg",
      quality: 84,
      fullPage: true,
    });
};
test("visitor can evaluate and change an isolated store", async ({
  page: p,
  context,
}) => {
  p.on("pageerror", (err) => {
    throw err;
  });
  await p.goto("/");
  await shot(p, "landing");
  await p.goto("/demo");
  await expect(p.getByRole("heading", { name: "Overview" })).toBeVisible();
  await shot(p, "dashboard");
  const link = async (s: string) => {
    await p
      .locator('nav a[href^="/' + s + '?"]')
      .first()
      .click();
    await expect(p.locator(".content h1")).toBeVisible();
  };
  const shop = async () => {
    const wait = context.waitForEvent("page");
    await p.getByRole("button", { name: /Open demo store/i }).click();
    const store = await wait;
    await store.waitForLoadState("domcontentloaded");
    await expect(store.locator("body")).toContainText("summer-sale");
    await expect(store.locator("body")).not.toContainText("fallback");
    return store;
  };
  const store = await shop();
  await shot(store, "store");
  await link("flags");
  await shot(p, "flags");
  await p.locator(".flagrow a").filter({ hasText: "summer-sale" }).click();
  await expect(p.getByLabel("Enabled", { exact: true })).toBeChecked();
  await shot(p, "configuration");
  await p.getByRole("slider").press("Home");
  await shot(p, "rollout");
  await p.getByRole("button", { name: "Save configuration" }).click();
  await expect(p.getByRole("status")).toContainText("saved");
  await store.reload();
  await expect(store.locator("body")).toContainText("false · DEFAULT");
  await link("audit");
  await expect(p.locator("details").first()).toContainText("CONFIG");
  await p.locator("summary").first().click();
  await shot(p, "audit");
  p.once("dialog", (d) => d.accept());
  const prior = p.locator("details").filter({ hasText: "summer-sale" }).nth(1);
  await prior.locator("summary").click();
  await prior.getByRole("button", { name: /Restore this version/ }).click();
  await expect(p.getByRole("status")).toContainText("saved");
  await store.reload();
  await expect(store.locator("body")).toContainText("true · ROLLOUT");
  await link("playground");
  await p.locator("select[name=key]").selectOption("pro-perks");
  await p.getByRole("button", { name: "Evaluate flag" }).click();
  await expect(p.locator("pre")).toContainText("RULE");
  await shot(p, "playground");
  await link("analytics");
  await expect(p.locator(".bars")).toBeVisible();
  await shot(p, "analytics");
  await p.getByLabel("Toggle theme").click();
  await expect(p.locator(".dark")).toBeVisible();
  await shot(p, "dark");
  await p.setViewportSize({ width: 390, height: 844 });
  await p.getByLabel("Navigation", { exact: true }).click();
  await link("flags");
  await expect(p.locator(".flagrow a").first()).toBeVisible();
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await shot(p, "mobile");
});
test("creates an organization, a project and a targeted flag; signout revokes access", async ({
  page: p,
}) => {
  const email = randomUUID() + "@example.com";
  const password = randomUUID();
  await p.goto("/register");
  await p.locator("[name=organization]").fill("E2E team");
  await p.locator("[name=email]").fill(email);
  await p.locator("[name=password]").fill(password);
  await p.getByRole("button", { name: "Create account" }).click();
  await p.getByText("New project", { exact: true }).click();
  await p.getByLabel("Project name").fill("App");
  await p.getByText("Create project", { exact: true }).click();
  await p.locator('nav a[href^="/flags?"]').click();
  await p.getByText("New flag", { exact: true }).click();
  await p.locator("input[name=key]").fill("beta");
  await p.getByText("Create flag", { exact: true }).click();
  await p.getByLabel("Enabled", { exact: true }).check();
  await p.getByRole("button", { name: /Add rule/ }).click();
  await p.getByRole("button", { name: "Save configuration" }).click();
  await expect(p.getByRole("status")).toContainText("saved");
  await p.getByRole("button", { name: /Log out/ }).click();
  await p.waitForURL("/");
  expect((await p.request.get("/api/v1/workspace")).status()).toBe(401);
  await p.goto("/login");
  await p.locator("[name=email]").fill(email);
  await p.locator("[name=password]").fill(password);
  await p.getByRole("button", { name: "Log in" }).click();
  await expect(p.getByRole("heading", { name: "Overview" })).toBeVisible();
});
