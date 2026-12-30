import { devices } from "@playwright/test";
import { withGuidepup } from "@guidepup/playwright";
export default withGuidepup({
  testDir: ".", testMatch: "sr.spec.ts", reporter: "list", timeout: 4 * 60_000, retries: process.platform === "darwin" ? 2 : 0,
  use: { actionTimeout: 15_000, baseURL: "http://localhost:4173", locale: "vi-VN" },
  projects: [
    { name: "nvda", use: { ...devices["Desktop Chrome"], locale: "vi-VN", browserName: "chromium" } },
    { name: "nvda-firefox", use: { ...devices["Desktop Firefox"], locale: "vi-VN", browserName: "firefox" } },
    { name: "voiceover", use: { ...devices["Desktop Safari"], locale: "vi-VN", browserName: "webkit" } },
  ],
});
