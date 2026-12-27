import { defineConfig } from "@playwright/test";
// The registration workflow is local-only. Select the disposable demo explicitly.
export default defineConfig({
  testDir: "./browser",
  testMatch: "workflow.spec.ts",
  grep: new RegExp(
    "^.*" + "visitor can evaluate and change an isolated store" + "$",
  ),
  workers: 1,
  timeout: 120000,
  expect: { timeout: 20000 },
  use: {
    baseURL: "https://releaseforge-jet.vercel.app",
    viewport: { width: 1440, height: 960 },
  },
});
