import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

// Requires `pnpm build` first. Separate from dev tests: Vite dev does not emit the PWA precache manifest.
export default defineConfig({
  ...base,
  testMatch: "**/solve-offline.production.ts",
  globalSetup: undefined,
  workers: 1,
  use: { ...base.use, baseURL: "http://127.0.0.1:3105" },
  webServer: {
    command: "pnpm start",
    env: { PORT: "3105" },
    url: "http://127.0.0.1:3105",
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
