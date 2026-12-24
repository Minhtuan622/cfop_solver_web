import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";

const PREVIEW = "http://127.0.0.1:4173";
mkdirSync("shots", { recursive: true });
const report = [];
const browser = await chromium.launch();
for (const lang of ["vi", "en"]) {
  for (const width of [768, 834, 1024, 1180, 1280, 1366, 1536]) {
    const context = await browser.newContext({ viewport: { width, height: 500 }, locale: "vi-VN" });
    await context.addInitScript(lang => {
      localStorage.setItem("cfop-language", lang);
      localStorage.setItem("cfop-experience-v1", "fast");
    }, lang);
    const page = await context.newPage();
    await page.goto(PREVIEW + "/mosaic", { waitUntil: "networkidle", timeout: 120_000 });
    await page.evaluate(() => document.fonts.ready);
    const rows = await page.evaluate(() => {
      const items = [...document.querySelectorAll("header nav a, header nav [aria-haspopup]")].filter(el => el.getClientRects().length);
      const nav = document.querySelector("header nav").getBoundingClientRect();
      return { lines: new Set(items.map(el => Math.round(el.getBoundingClientRect().top))).size, count: items.length, spare: Math.round(items[0].getBoundingClientRect().left - nav.left), header: Math.round(document.querySelector("header").getBoundingClientRect().height), logoRight: Math.round(document.querySelector("header a").getBoundingClientRect().right), first: Math.round(items[0].getBoundingClientRect().left) };
    });
    report.push({ lang, width, ...rows });
    if (lang === "vi" && (width === 1024 || width === 1280)) await page.screenshot({ path: `shots/nav-${width}.jpg`, type: "jpeg", quality: 85, clip: { x: 0, y: 0, width, height: 120 } });
    await context.close();
  }
}
writeFileSync("shots/report.json", JSON.stringify(report, null, 1));
await browser.close();
