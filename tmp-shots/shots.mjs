import { chromium } from "@playwright/test";
import { mkdirSync, statSync, writeFileSync } from "node:fs";

const PREVIEW = "http://127.0.0.1:4173";
mkdirSync("shots", { recursive: true });
const report = [];
const browser = await chromium.launch();

const SIZES = { phone: [390, 844], small: [768, 1024], tablet: [1024, 768], desk: [1366, 800] };
async function open(device, theme) {
  const [width, height] = SIZES[device];
  const touch = device !== "desk";
  const context = await browser.newContext({ viewport: { width, height }, locale: "vi-VN", acceptDownloads: true, ...(touch ? { hasTouch: true, isMobile: true } : {}) });
  await context.addInitScript(theme => {
    localStorage.setItem("cfop-theme", theme);
    localStorage.setItem("cfop-language", "vi");
    localStorage.setItem("cfop-experience-v1", "fast");
  }, theme);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(String(error)));
  return { context, page, errors };
}
const shot = async (page, errors, name, fullPage = false) => {
  await page.evaluate(() => document.fonts.ready);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  report.push({ name, overflow, errors: errors.splice(0), url: page.url() });
  await page.screenshot({ path: `shots/${name}.jpg`, type: "jpeg", quality: 85, fullPage });
};
const step = async (name, run) => {
  try { await run(); } catch (error) { report.push({ name, failed: String(error) }); }
};
const go = (page, path) => page.goto(PREVIEW + path, { waitUntil: "networkidle", timeout: 120_000 });

for (const [device, theme] of [["desk", "light"], ["tablet", "dark"], ["small", "light"]]) {
  await step(`${device}-nav`, async () => {
    const { context, page, errors } = await open(device, theme);
    await go(page, "/mosaic");
    const button = page.getByRole("button", { name: "Góc vui" });
    if (await button.count()) await button.first().click();
    await page.waitForTimeout(800);
    await shot(page, errors, `${device}-1-nav`);
    await context.close();
  });
}
await step("phone-more", async () => {
  const { context, page, errors } = await open("phone", "light");
  await go(page, "/mosaic");
  await page.getByRole("button", { name: /^Thêm/ }).click();
  await page.waitForTimeout(800);
  await shot(page, errors, "phone-1-more");
  await context.close();
});
for (const [device, theme] of [["phone", "light"], ["desk", "dark"], ["tablet", "light"]]) {
  await step(`${device}-mosaic`, async () => {
    const { context, page, errors } = await open(device, theme);
    await go(page, "/mosaic");
    await page.locator('input[type="file"]').setInputFiles("tmp-shots/astronaut.png");
    await page.locator('canvas[role="img"]').first().waitFor();
    await page.waitForTimeout(1500);
    await shot(page, errors, `${device}-2-mosaic-20`, true);

    await page.getByRole("button", { name: "30", exact: true }).click();
    const zoom = page.locator('input[type="range"]');
    await zoom.fill("1.9");
    const frame = page.getByRole("img", { name: /^Khung cắt ảnh/ });
    await frame.scrollIntoViewIfNeeded();
    const box = await frame.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 10, box.y + box.height / 2 + 90, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(1500);
    const board = page.getByRole("img", { name: /^Ghép tranh rubik\./ });
    await board.scrollIntoViewIfNeeded();
    const area = await board.boundingBox();
    await board.click({ position: { x: area.width * 0.5, y: area.height * 0.4 } });
    await page.waitForTimeout(800);
    report.push({ name: `${device}-selected`, label: await board.getAttribute("aria-label"), board: area });
    await shot(page, errors, `${device}-3-mosaic-30-zoom`, true);

    if (device === "desk") {
      await page.getByRole("button", { name: "40", exact: true }).click();
      await zoom.fill("1");
      const started = Date.now();
      await page.waitForTimeout(2000);
      const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Lưu ảnh tranh" }).click()]);
      await download.saveAs("shots/download-40.png");
      report.push({ name: "download-40", bytes: statSync("shots/download-40.png").size, ms: Date.now() - started });
      await page.getByRole("button", { name: "Đúng màu" }).click();
      await page.getByRole("button", { name: "30", exact: true }).click();
      await page.waitForTimeout(1500);
      await shot(page, errors, "desk-4-mosaic-color", true);
      await page.getByRole("button", { name: "Rõ nét" }).click();
      await page.locator('input[type="file"]').setInputFiles("tmp-shots/chelsea.png");
      await page.waitForTimeout(2000);
      await shot(page, errors, "desk-5-mosaic-cat", true);
    }
    await context.close();
  });
}
await step("challenge-redirect", async () => {
  const { context, page, errors } = await open("desk", "light");
  await go(page, "/challenge?event=333&scramble=R+U2");
  await page.waitForTimeout(1500);
  await shot(page, errors, "desk-6-challenge-redirect");
  await context.close();
});
writeFileSync("shots/report.json", JSON.stringify(report, null, 1));
await browser.close();
