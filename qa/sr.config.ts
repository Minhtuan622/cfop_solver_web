import { devices } from "@playwright/test";
import { withGuidepup } from "@guidepup/playwright";
export default withGuidepup({
  testDir: ".", testMatch: "sr.spec.ts", reporter: "list", timeout: 8 * 60_000, retries: 0,
  use: { baseURL: "http://localhost:4173", locale: "vi-VN" },
  projects: [
    { name: "nvda", use: { ...devices["Desktop Chrome"], locale: "vi-VN", browserName: "chromium" } },
    { name: "nvda-firefox", use: { ...devices["Desktop Firefox"], locale: "vi-VN", browserName: "firefox" } },
    { name: "voiceover", use: { ...devices["Desktop Safari"], locale: "vi-VN", browserName: "webkit" } },
  ],
});
