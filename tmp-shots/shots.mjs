import { chromium, devices } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";

const PREVIEW = "http://127.0.0.1:4173";
mkdirSync("shots", { recursive: true });
const report = [];
const browser = await chromium.launch();

const seed = [95_210, 88_470, 91_030, 102_660, 86_900].map((elapsedMs, index) => ({
  id: `seed-${index}`, relayId: "relay-2-4", elapsedMs, penalty: "none", scrambles: ["R U' F2", "D2 R2 U F", "Uw2 R F' Rw"], createdAt: Date.now() - (index + 1) * 600_000,
}));

async function open(name, options, relayId) {
  const context = await browser.newContext({ locale: "vi-VN", ...options });
  await context.addInitScript(([relayId, seed]) => {
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    localStorage.setItem("cfop-language", "vi");
    localStorage.setItem("cfop-experience-v1", "fast");
    localStorage.setItem("cfop-timer-relay", relayId);
    localStorage.setItem("cfop-relay-results-v1", JSON.stringify(seed));
  }, [relayId, seed]);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(String(error)));
  await page.goto(PREVIEW + "/timer", { waitUntil: "networkidle", timeout: 120_000 });
  await page.evaluate(() => document.fonts.ready);
  await page.getByText("Đang tạo scramble").waitFor({ state: "hidden", timeout: 120_000 });
  await page.waitForTimeout(4000);
  return { context, page, errors };
}
const shot = (page, name) => page.screenshot({ path: `shots/${name}.jpg`, type: "jpeg", quality: 85 });
const measure = page => page.evaluate(() => ({
  scroll: [document.documentElement.scrollHeight, window.innerHeight, document.documentElement.scrollWidth, window.innerWidth],
  scramble: document.querySelector('p[aria-live="polite"]')?.textContent?.slice(0, 80),
}));

const phone = { ...devices["iPhone 13"], defaultBrowserType: undefined };
const desktop = { viewport: { width: 1366, height: 768 } };
for (const [device, options] of [["dien-thoai", phone], ["may-tinh", desktop]]) {
  for (const relayId of ["relay-2-4", "relay-2-7"]) {
    const name = `${device}-${relayId}`;
    const { context, page, errors } = await open(name, options, relayId);
    try {
      await shot(page, name);
      const entry = { name, ...(await measure(page)), errors };
      const chips = page.getByRole("group", { name: "Các khối trong relay" }).getByRole("button");
      entry.chips = await chips.allTextContents();
      entry.scrambles = [];
      for (let index = 0; index < entry.chips.length; index++) {
        await chips.nth(index).click();
        await page.waitForTimeout(500);
        entry.scrambles.push((await measure(page)).scramble);
      }
      await shot(page, `${name}-khoi-cuoi`);
      if (relayId === "relay-2-4") {
        // Chạy thử một lượt bằng phím cách: mở quan sát, bắt đầu, dừng.
        const tap = async () => { await page.keyboard.down("Space"); await page.waitForTimeout(700); await page.keyboard.up("Space"); };
        await tap(); await page.waitForTimeout(400); await tap(); await page.waitForTimeout(1500);
        await shot(page, `${name}-dang-giai`);
        await page.keyboard.press("Space");
        await page.waitForTimeout(3000);
        entry.saved = await page.evaluate(() => JSON.parse(localStorage.getItem("cfop-relay-results-v1")).length);
        entry.history = await page.evaluate(() => localStorage.getItem("cfop-solve-history-v1"));
        await shot(page, `${name}-xong`);
        await page.getByRole("button", { name: /^Các lượt relay:/ }).click();
        await page.waitForTimeout(800);
        await shot(page, `${name}-cac-luot`);
        await page.keyboard.press("Escape");
        await page.waitForTimeout(600);
        await page.getByRole("combobox").first().click();
        await page.waitForTimeout(600);
        await page.getByRole("option", { name: "Relay 2-7" }).scrollIntoViewIfNeeded();
        await shot(page, `${name}-o-chon`);
        await page.getByRole("option", { name: "3×3×3" }).click();
        await page.waitForTimeout(3000);
        entry.backToSingle = await page.evaluate(() => [localStorage.getItem("cfop-timer-relay"), localStorage.getItem("cfop-timer-event")]);
        await shot(page, `${name}-ve-3x3`);
      }
      report.push(entry);
    } catch (error) {
      report.push({ name, failed: String(error).slice(0, 600), errors });
      await shot(page, `${name}-loi`);
    }
    await context.close();
  }
}
writeFileSync("shots/report.json", JSON.stringify(report, null, 1));
await browser.close();
