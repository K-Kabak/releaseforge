import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./browser",
  workers: 1,
  timeout: 60000,
  expect: { timeout: 12000 },
  use: {
    baseURL: "http://localhost:3000",
    viewport: { width: 1440, height: 960 },
  },
  webServer: [
    {
      command: "pnpm start",
      url: "http://localhost:3000",
      reuseExistingServer: !process.env.CI,
      timeout: 90000,
    },
    {
      command: "pnpm --filter ./apps/demo start",
      url: "http://localhost:3001",
      reuseExistingServer: !process.env.CI,
      timeout: 90000,
    },
  ],
});
