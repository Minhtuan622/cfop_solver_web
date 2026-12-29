import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: ".",
  testMatch: "**/*.qa.ts",
  outputDir: "./out/results",
  fullyParallel: true,
  workers: 3,
  retries: 1,
  timeout: 120_000,
  expect: { timeout: 10_000 },
  reporter: [["./reporter.cjs"], ["json", { outputFile: "./out/report.json" }]],
  use: {
    baseURL: "http://127.0.0.1:3105",
    locale: "vi-VN",
    timezoneId: "Asia/Ho_Chi_Minh",
    serviceWorkers: "block",
    bypassCSP: true,
    screenshot: "only-on-failure",
    actionTimeout: 10_000,
    navigationTimeout: 45_000,
  },
  projects: ["chromium", "webkit", "firefox"].map(name => ({ name, use: { browserName: name as "chromium" } })),
  webServer: { command: "pnpm start", cwd: "..", env: { PORT: "3105" }, url: "http://127.0.0.1:3105", timeout: 120_000, reuseExistingServer: false },
});
