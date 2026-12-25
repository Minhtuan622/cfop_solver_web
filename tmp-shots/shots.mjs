import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";

const BASE = "http://127.0.0.1:3000";
mkdirSync("shots", { recursive: true });
const report = { errors: [] };
const browser = await chromium.launch();
const go = async (page, path) => {
  await page.goto(BASE + path, { waitUntil: "networkidle", timeout: 120_000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1500);
};

for (const phone of [false, true]) {
  const name = phone ? "dien-thoai" : "may-tinh";
  const context = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 900 }, locale: "vi-VN", isMobile: phone, hasTouch: phone });
  await context.addInitScript(() => {
    localStorage.setItem("cfop-language", "vi");
    localStorage.setItem("cfop-experience-v1", "fast");
  });
  const page = await context.newPage();
  page.on("pageerror", error => report.errors.push(String(error)));
  await go(page, "/awards?tab=wca");
  await page.screenshot({ path: `shots/${name}-wca.jpg`, type: "jpeg", quality: 80, fullPage: true });
  if (!phone) {
    await page.getByRole("region", { name: "Đi giải nhiều nhất" }).evaluate(element => element.scrollIntoView({ block: "start" }));
    await page.waitForTimeout(500);
    await page.screenshot({ path: `shots/${name}-wca-phia-duoi.jpg`, type: "jpeg", quality: 80 });
  }
  report[`${name}-overflow`] = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  report.login = await page.evaluate(async () => (await fetch("/api/trpc/cfopAccount.login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ json: { email: "demo+001@cfop-demo.test", password: "DemoPass123!" } }) })).status);
  await go(page, "/awards?tab=vote");
  await page.getByRole("region", { name: "VĐV Việt Nam của năm" }).getByRole("button", { name: "Thêm đề cử" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Cuber mẫu An" }).click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `shots/${name}-goi-y-de-cu.jpg`, type: "jpeg", quality: 80 });
  await context.close();
}
writeFileSync("shots/report.json", JSON.stringify(report, null, 1));
await browser.close();
