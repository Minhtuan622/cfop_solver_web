import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

mkdirSync("shots-year", { recursive: true });
const browser = await chromium.launch();
for (const phone of [false, true]) {
  const name = phone ? "dien-thoai" : "may-tinh";
  const context = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 900 }, locale: "vi-VN", isMobile: phone, hasTouch: phone });
  await context.addInitScript(() => {
    localStorage.setItem("cfop-language", "vi");
    localStorage.setItem("cfop-experience-v1", "fast");
  });
  const page = await context.newPage();
  await page.goto("http://127.0.0.1:3000/awards?tab=wca", { waitUntil: "networkidle", timeout: 120_000 });
  const card = page.locator('section[aria-labelledby="award-wcaFastest"]');
  await card.waitFor({ timeout: 60_000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `shots-year/${name}.jpg`, type: "jpeg", quality: 85 });
  await context.close();
}
await browser.close();
