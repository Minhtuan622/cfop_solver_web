import { defineConfig } from "@playwright/test";
const cr = { args: ["--no-sandbox", "--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] };
export default defineConfig({
  testDir: ".",
  globalSetup: "../e2e/global-setup.ts",
  outputDir: "../test-results",
  fullyParallel: true,
  workers: 2,
  retries: 0,
  reporter: "list",
  expect: { timeout: 15_000 },
  timeout: 150_000,
  use: { baseURL: "http://127.0.0.1:3000", locale: "vi-VN", timezoneId: "Asia/Ho_Chi_Minh", headless: true, trace: "off", actionTimeout: 15_000 },
  projects: [
    { name: "cr-desk", grepInvert: /@touch/, use: { browserName: "chromium", launchOptions: cr } },
    { name: "cr-touch", grepInvert: /@desk/, use: { browserName: "chromium", launchOptions: cr, hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } } },
    { name: "wk-desk", grepInvert: /@touch|@cr/, use: { browserName: "webkit" } },
    { name: "wk-touch", grepInvert: /@desk|@cr/, use: { browserName: "webkit", hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } } },
    { name: "ff-desk", grepInvert: /@touch|@cr/, use: { browserName: "firefox", headless: !process.env.HEADED, launchOptions: { firefoxUserPrefs: { "webgl.force-enabled": true, "webgl.disabled": false } } } },
  ],
  webServer: { command: "pnpm dev", cwd: "..", url: "http://127.0.0.1:3000", reuseExistingServer: false, timeout: 120_000 },
});
