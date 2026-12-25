import { chromium, devices } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";

const PREVIEW = "http://127.0.0.1:4173";
mkdirSync("shots", { recursive: true });
const report = [];
const browser = await chromium.launch();

async function open(options, eventId) {
  const context = await browser.newContext({ locale: "vi-VN", ...options });
  await context.addInitScript(eventId => {
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    localStorage.setItem("cfop-language", "vi");
    localStorage.setItem("cfop-experience-v1", "fast");
    localStorage.setItem("cfop-timer-event", eventId);
  }, eventId);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(String(error)));
  await page.goto(PREVIEW + "/timer", { waitUntil: "networkidle", timeout: 120_000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(6000);
  return { context, page, errors };
}
const shot = (page, name) => page.screenshot({ path: `shots/${name}.jpg`, type: "jpeg", quality: 85 });
const state = page => page.evaluate(() => ({
  boxes: [...document.querySelectorAll('[role="combobox"]')].filter(node => node.getBoundingClientRect().width).map(node => {
    const box = node.getBoundingClientRect();
    return [node.textContent, Math.round(box.left), Math.round(box.top), Math.round(box.width), Math.round(box.height)];
  }),
  width: [document.documentElement.scrollWidth, window.innerWidth],
}));

const phone = { ...devices["iPhone 13"], defaultBrowserType: undefined };
const small = { ...phone, viewport: { width: 320, height: 640 } };
const desktop = { viewport: { width: 1366, height: 768 } };
for (const [name, options] of [["dien-thoai", { ...phone, colorScheme: "dark" }], ["dien-thoai-nho", small], ["may-tinh", { ...desktop, colorScheme: "dark" }]]) {
  const { context, page, errors } = await open(options, "333");
  const entry = { name, errors, steps: [] };
  const puzzle = page.getByRole("combobox", { name: "Loại khối" });
  const variant = page.getByRole("combobox", { name: "Kiểu giải" });
  const pick = async (box, option) => {
    await box.click(); await page.waitForTimeout(600);
    await page.getByRole("option", { name: option, exact: true }).click(); await page.waitForTimeout(3000);
    entry.steps.push([option, await state(page)]);
  };
  try {
    entry.steps.push(["start", await state(page)]);
    await shot(page, `${name}-3x3`);
    await puzzle.click(); await page.waitForTimeout(700);
    entry.puzzles = await page.getByRole("option").allTextContents();
    await shot(page, `${name}-o-khoi`);
    await page.keyboard.press("Escape"); await page.waitForTimeout(500);
    await variant.click(); await page.waitForTimeout(700);
    entry.variants = await page.getByRole("option").allTextContents();
    await shot(page, `${name}-o-kieu`);
    await page.keyboard.press("Escape"); await page.waitForTimeout(500);
    await pick(variant, "OH");
    await pick(variant, "BLD");
    await pick(variant, "FMC");
    await pick(variant, "MBLD");
    await shot(page, `${name}-mbld`);
    await pick(puzzle, "4×4×4");
    await pick(variant, "BLD");
    await shot(page, `${name}-4x4-bld`);
    await pick(puzzle, "Megaminx");
    await shot(page, `${name}-mega`);
    await pick(puzzle, "Relay");
    await shot(page, `${name}-relay`);
    await pick(puzzle, "5×5×5");
  } catch (error) {
    entry.failed = String(error).slice(0, 600);
    await shot(page, `${name}-loi`);
  }
  report.push(entry);
  await context.close();
}
writeFileSync("shots/report.json", JSON.stringify(report, null, 1));
await browser.close();
