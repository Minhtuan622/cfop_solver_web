import { defineConfig } from "@playwright/test";
import base from "./playwright.config";
// Chỉ có trên nhánh thử: chạy cùng bộ ca trên từng engine, giữ ảnh khi hỏng.
export default defineConfig({
  ...base,
  testMatch: undefined,
  globalSetup: undefined,
  retries: Number(process.env.QA_RETRIES ?? 0),
  timeout: 120_000,
  workers: 2,
  reporter: [["list"], ["json", { outputFile: "qa-out/results.json" }]],
  outputDir: "qa-out/artifacts",
  use: { ...base.use, browserName: (process.env.QA_BROWSER ?? "chromium") as "chromium", screenshot: "only-on-failure" },
  webServer: process.env.QA_PROD
    ? { command: "pnpm start", env: { PORT: "3000" }, url: "http://127.0.0.1:3000", reuseExistingServer: false, timeout: 120_000 }
    : base.webServer,
});
