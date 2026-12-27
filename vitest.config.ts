import { defineConfig } from "vitest/config";
import { existsSync } from "node:fs";
if (!process.env.DATABASE_URL && existsSync(".env")) process.loadEnvFile();
export default defineConfig({
  test: { include: ["**/*.test.ts"], testTimeout: 15000 },
});
