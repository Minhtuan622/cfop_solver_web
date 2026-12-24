import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";

const BASE = "http://127.0.0.1:3000";
const PREVIEW = "http://127.0.0.1:4173";
mkdirSync("shots", { recursive: true });
const day = 86_400_000;
const history = Array.from({ length: 260 }, (_, i) => ({
  id: `s${i}`, createdAt: Date.now() - Math.floor(i / 12) * day - i * 1000, elapsedMs: i === 7 ? 9420 : 11000 + (i % 9) * 420, inspectionMs: 8000,
  input: "R U2 F' L2 D B2 R' U F2 D'", inputKind: "scramble", moves: 0, penalty: "none", solution: "", note: "", tags: [], phaseSplits: [], eventId: "333",
}));
const report = [];
const browser = await chromium.launch();

async function open(device, theme, extra = {}) {
  const viewport = device === "phone" ? { width: 390, height: 844 } : { width: 1366, height: 800 };
  const context = await browser.newContext(device === "phone" ? { viewport, hasTouch: true, isMobile: true, locale: "vi-VN" } : { viewport, locale: "vi-VN" });
  await context.addInitScript(([theme, history, extra]) => {
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    localStorage.setItem("cfop-theme", theme);
    localStorage.setItem("cfop-language", "vi");
    localStorage.setItem("cfop-inspection-enabled", "off");
    localStorage.setItem("cfop-timer-inspection", "off");
    localStorage.setItem("cfop-solve-history-v1", JSON.stringify(history));
    localStorage.setItem("cfop-experience-v1", "fast");
    for (const [key, value] of Object.entries(extra)) localStorage.setItem(key, value);
  }, [theme, history, extra]);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(String(error)));
  return { context, page, errors };
}
const shot = async (page, errors, name, fullPage = false) => {
  await page.evaluate(() => document.fonts.ready);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  report.push({ name, overflow, errors: errors.splice(0) });
  await page.screenshot({ path: `shots/${name}.jpg`, type: "jpeg", quality: 85, fullPage });
};
const step = async (name, run) => {
  try { await run(); } catch (error) { report.push({ name, failed: String(error) }); }
};

for (const [label, base] of [["dev", BASE], ["build", PREVIEW]]) {
  await step(`probe-${label}`, async () => {
    const { context, page, errors } = await open("desk", "dark");
    await page.goto(base + "/mosaic", { waitUntil: "networkidle", timeout: 120_000 });
    await page.locator("main input[type=file]").setInputFiles("client/public/icon-512.png");
    await page.waitForTimeout(2500);
    await page.getByRole("button", { name: /^Khối 32:/ }).click();
    await page.waitForTimeout(1200);
    await shot(page, errors, `probe-${label}-1-clicked`);
    await page.mouse.move(5, 795);
    await page.waitForTimeout(800);
    await shot(page, errors, `probe-${label}-2-mouse-away`);
    await page.evaluate(() => document.activeElement?.blur?.());
    await page.waitForTimeout(800);
    await shot(page, errors, `probe-${label}-3-blurred`);
    const info = await page.evaluate(() => {
      const group = document.querySelector("main g[aria-pressed=true]");
      return [...group.children].slice(0, 5).map(node => {
        const box = node.getBoundingClientRect();
        const style = getComputedStyle(node);
        return { html: node.outerHTML.slice(0, 200), box: [box.x, box.y, box.width, box.height].map(Math.round), rx: style.rx, ry: style.ry, width: style.width, transform: style.transform, outline: style.outline, stroke: style.stroke };
      });
    });
    report.push({ name: `probe-${label}-info`, info });
    await context.close();
  });
}
writeFileSync("shots/report.json", JSON.stringify(report, null, 1));
await browser.close();
