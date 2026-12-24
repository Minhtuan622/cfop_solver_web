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

// Khung hình đầu của bản build: chặn mã chính, chỉ còn HTML, CSS và script trong <head>.
for (const [device, theme] of [["phone", "light"], ["desk", "dark"]]) {
  await step(`${device}-first-frame`, async () => {
    const { context, page, errors } = await open(device, theme);
    await page.route(/\/assets\/.*\.js$/, route => route.abort());
    await page.goto(PREVIEW + "/", { waitUntil: "load", timeout: 60_000 });
    await page.waitForTimeout(800);
    const info = await page.evaluate(() => ({ season: document.documentElement.dataset.season ?? null, background: getComputedStyle(document.body).backgroundColor }));
    report.push({ name: `${device}-first-frame-info`, ...info });
    await shot(page, errors, `${device}-1-first-frame`);
    await context.close();
  });
}

for (const [device, theme] of [["phone", "light"], ["desk", "dark"]]) {
  await step(`${device}-recap`, async () => {
    const { context, page, errors } = await open(device, theme);
    await page.goto(BASE + "/recap", { waitUntil: "networkidle", timeout: 120_000 });
    await page.locator("main img[src^='blob:']").waitFor({ timeout: 30_000 });
    await page.waitForTimeout(1500);
    await shot(page, errors, `${device}-2-recap`, true);
    await context.close();
  });
  await step(`${device}-mosaic`, async () => {
    const { context, page, errors } = await open(device, theme);
    await page.goto(BASE + "/mosaic", { waitUntil: "networkidle", timeout: 120_000 });
    await page.waitForTimeout(2000);
    await shot(page, errors, `${device}-3-mosaic-empty`);
    await page.locator("main input[type=file]").setInputFiles("client/public/icon-512.png");
    await page.waitForTimeout(2500);
    await page.getByRole("button", { name: /^Khối 32:/ }).click();
    await page.waitForTimeout(1200);
    await shot(page, errors, `${device}-4-mosaic`, true);
    await context.close();
  });
  await step(`${device}-challenge`, async () => {
    const { context, page, errors } = await open(device, theme);
    await page.goto(BASE + "/challenge", { waitUntil: "networkidle", timeout: 120_000 });
    await page.waitForTimeout(1500);
    await shot(page, errors, `${device}-5-challenge-new`);
    const link = "/challenge?event=333&scramble=R+U2+F%27+L2+D+B2+R%27+U+F2+D%27&r=Ti%E1%BA%BFn+Anh~1850~";
    await page.goto(BASE + link, { waitUntil: "networkidle" });
    await page.waitForTimeout(4000);
    await shot(page, errors, `${device}-6-challenge-solve`, true);
    // Có 15 giây quan sát: lần một vào quan sát, lần hai chạy, lần ba dừng.
    for (let press = 0; press < 3; press += 1) {
      await page.keyboard.press("Space", { delay: 400 });
      await page.waitForTimeout(1500);
    }
    await page.getByRole("textbox", { name: "Tên của bạn" }).fill("Tuấn");
    await page.waitForTimeout(600);
    await shot(page, errors, `${device}-7-challenge-done`, true);
    await context.close();
  });
  await step(`${device}-menu`, async () => {
    const { context, page, errors } = await open(device, theme);
    await page.goto(BASE + "/recap", { waitUntil: "networkidle", timeout: 120_000 });
    if (device === "phone") await page.getByRole("button", { name: /Thêm/ }).last().click();
    else await page.getByRole("button", { name: /Luyện tập/ }).first().click();
    await page.waitForTimeout(1200);
    await shot(page, errors, `${device}-8-menu`);
    await context.close();
  });
}
writeFileSync("shots/report.json", JSON.stringify(report, null, 1));
await browser.close();
