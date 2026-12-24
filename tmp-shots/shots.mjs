import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";

const BASE = "http://127.0.0.1:3000";
mkdirSync("shots", { recursive: true });
const DAY = 86_400_000;
const at = text => new Date(text).getTime();
const NOW = at("2026-12-24T09:00:00Z");
const history = (now, count, gap) => Array.from({ length: count }, (_, i) => ({
  id: `s${i}`, createdAt: now - gap * DAY - (i + 1) * 20_000, elapsedMs: 12000 + (i % 7) * 310, inspectionMs: 8000, input: "R U2 F' L2 D B2 R' U F2 D'",
  inputKind: "scramble", moves: 0, penalty: "none", solution: "", note: "", tags: [], phaseSplits: [], eventId: "333",
}));
const cases = [
  ["new", NOW, 0, 0], ["2x2", NOW, 20, 0], ["4x4", NOW, 240, 0], ["7x7", NOW, 2200, 0], ["sleep", NOW, 600, 5],
  ["dog", at("2030-03-10T09:00:00Z"), 2200, 0], ["snake", at("2037-03-10T09:00:00Z"), 1200, 0],
];
const devices = [["phone", { width: 390, height: 844 }], ["small", { width: 360, height: 700 }], ["desk", { width: 1280, height: 800 }], ["laptop", { width: 1366, height: 700 }]];
const report = [];
const browser = await chromium.launch();
const open = async (now, entries, device, viewport) => {
  const touch = device === "phone" || device === "small";
  const context = await browser.newContext(touch ? { viewport, hasTouch: true, isMobile: true } : { viewport });
  await context.addInitScript(([entries]) => {
    localStorage.setItem("cfop-season-decor", "off");
    localStorage.setItem("cfop-language", "vi");
    if (!localStorage.getItem("cfop-solve-history-v1")) localStorage.setItem("cfop-solve-history-v1", JSON.stringify(entries));
  }, [entries]);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(String(error)));
  return { context, page, errors };
};
for (const [name, now, count, gap] of cases) {
  for (const [device, viewport] of devices) {
    const { context, page, errors } = await open(now, history(now, count, gap), device, viewport);
    await page.clock.setFixedTime(now);
    await page.goto(BASE + "/", { waitUntil: "networkidle", timeout: 90_000 });
    await page.waitForTimeout(1200);
    await page.evaluate(() => document.fonts.ready);
    const measure = () => page.evaluate(() => ({
      overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      scrollY: document.documentElement.scrollHeight - document.documentElement.clientHeight,
      h1: Math.round(document.querySelector("h1")?.getBoundingClientRect().height ?? 0),
    }));
    const size = await measure();
    const art = await page.evaluate(() => document.querySelector("[data-mascot]")?.getAttribute("data-mascot"));
    await page.screenshot({ path: `shots/${name}-${device}.jpg`, type: "jpeg", quality: 88 });
    if ((device === "phone" || device === "desk") && ["new", "4x4", "7x7", "sleep"].includes(name)) {
      await page.locator("button:has([data-mascot])").click();
      await page.waitForTimeout(900);
      await page.screenshot({ path: `shots/${name}-${device}-sheet.jpg`, type: "jpeg", quality: 88 });
    }
    report.push({ file: `${name}-${device}`, art, ...size, errors: errors.splice(0) });
    await context.close();
  }
}
// Trang bấm giờ: giải một lượt bằng phím cách để thấy thông báo kinh nghiệm.
for (const [name, count] of [["timer", 3], ["levelup", 14]]) {
  const { context, page, errors } = await open(Date.now(), history(Date.now(), count, 0), "desk", { width: 1280, height: 800 });
  await page.goto(BASE + "/timer", { waitUntil: "networkidle", timeout: 90_000 });
  await page.waitForTimeout(7000);
  await page.keyboard.down("Space");
  await page.waitForTimeout(900);
  await page.keyboard.up("Space");
  await page.waitForTimeout(2500);
  await page.keyboard.down("Space");
  await page.waitForTimeout(150);
  await page.keyboard.up("Space");
  await page.waitForTimeout(1200);
  const solves = await page.evaluate(() => JSON.parse(localStorage.getItem("cfop-solve-history-v1") ?? "[]").length);
  const toasts = await page.evaluate(() => [...document.querySelectorAll("[data-sonner-toast]")].map(node => node.textContent));
  await page.screenshot({ path: `shots/${name}-desk.jpg`, type: "jpeg", quality: 88 });
  report.push({ file: name, solves, toasts, errors: errors.splice(0) });
  await context.close();
}
writeFileSync("shots/report.json", JSON.stringify(report, null, 1));
await browser.close();
