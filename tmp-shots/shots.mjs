import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";

const BASE = "http://127.0.0.1:3000";
mkdirSync("shots", { recursive: true });
const DAY = 86_400_000;
const NOW = new Date("2026-12-24T09:00:00Z").getTime();
const history = (now, count, gap) => Array.from({ length: count }, (_, i) => ({
  id: `s${i}`, createdAt: now - (gap + i) * DAY - 60_000, elapsedMs: 12000 + (i % 7) * 310, inspectionMs: 8000, input: "R U2 F' L2 D B2 R' U F2 D'",
  inputKind: "scramble", moves: 0, penalty: "none", solution: "", note: "", tags: [], phaseSplits: [], eventId: "333",
}));
const cases = [
  ["new", NOW, 0, 0], ["week", NOW, 8, 0], ["month", NOW, 31, 0], ["sleep", NOW, 31, 4],
  ["goat", new Date("2027-02-10T09:00:00Z").getTime(), 31, 0], ["goatweek", new Date("2027-02-10T09:00:00Z").getTime(), 8, 0],
];
const devices = [["phone", { width: 390, height: 844 }], ["small", { width: 360, height: 700 }], ["desk", { width: 1280, height: 800 }]];
const report = [];
const browser = await chromium.launch();
for (const [name, now, count, gap] of cases) {
  for (const [device, viewport] of devices) {
    for (const theme of name === "month" ? ["light", "dark"] : ["light"]) {
      const context = await browser.newContext(device === "desk" ? { viewport } : { viewport, hasTouch: true, isMobile: true });
      await context.addInitScript(([theme, entries]) => {
        localStorage.setItem("cfop-season-decor", "off");
        localStorage.setItem("cfop-theme", theme);
        localStorage.setItem("cfop-language", "vi");
        localStorage.setItem("cfop-solve-history-v1", JSON.stringify(entries));
      }, [theme, history(now, count, gap)]);
      const page = await context.newPage();
      const errors = [];
      page.on("pageerror", error => errors.push(String(error)));
      await page.clock.setFixedTime(now);
      await page.goto(BASE + "/", { waitUntil: "networkidle", timeout: 90_000 });
      await page.waitForTimeout(1200);
      await page.evaluate(() => document.fonts.ready);
      const measure = () => page.evaluate(() => ({
        overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        scrollY: document.documentElement.scrollHeight - document.documentElement.clientHeight,
        h1: Math.round(document.querySelector("h1")?.getBoundingClientRect().height ?? 0),
      }));
      const withMascot = await measure();
      const art = await page.evaluate(() => document.querySelector("[data-mascot]")?.getAttribute("data-mascot"));
      const file = `${name}-${theme}-${device}`;
      await page.screenshot({ path: `shots/${file}.jpg`, type: "jpeg", quality: 88 });
      await page.evaluate(() => { const b = document.querySelector("[data-mascot]")?.closest("button"); if (b) b.style.display = "none"; });
      const without = await measure();
      await page.evaluate(() => { const b = document.querySelector("[data-mascot]")?.closest("button"); if (b) b.style.display = ""; });
      if (device === "phone" && theme === "light") {
        await page.locator("button:has([data-mascot])").click();
        await page.waitForTimeout(900);
        await page.screenshot({ path: `shots/${file}-sheet.jpg`, type: "jpeg", quality: 88 });
      }
      report.push({ file, art, withMascot, without, errors: errors.splice(0) });
      await context.close();
    }
  }
}
writeFileSync("shots/report.json", JSON.stringify(report, null, 1));
await browser.close();
