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
  for (const theme of device === "dien-thoai" ? ["light", "dark"] : ["light"]) {
    const name = theme === "dark" ? `${device}-toi` : device;
    const { context, page, errors } = await open(name, { ...options, colorScheme: theme }, "relay-2-4");
    const entry = { name, errors };
    try {
      const boxes = page.getByRole("combobox");
      const listSize = () => page.evaluate(() => { const box = document.querySelector('[role="listbox"]').getBoundingClientRect(); return [Math.round(box.width), Math.round(box.height), Math.round(box.left), Math.round(box.right), window.innerWidth]; });
      await boxes.nth(0).click(); await page.waitForTimeout(700);
      entry.mainList = await listSize();
      await shot(page, `${name}-o-khoi`);
      await page.keyboard.press("Escape"); await page.waitForTimeout(500);
      await boxes.nth(1).click(); await page.waitForTimeout(700);
      entry.relayOptions = await page.getByRole("option").allTextContents();
      await shot(page, `${name}-o-bo`);
      await page.getByRole("option", { name: "Guildford", exact: true }).click();
      await page.getByText("Đang tạo scramble").waitFor({ state: "hidden", timeout: 180_000 });
      await page.waitForTimeout(5000);
      const chips = page.getByRole("group", { name: "Các khối trong relay" }).getByRole("button");
      entry.chips = await chips.allTextContents();
      entry.scrambles = [];
      for (let index = 0; index < entry.chips.length; index++) {
        await chips.nth(index).click(); await page.waitForTimeout(300);
        entry.scrambles.push((await measure(page)).scramble?.slice(0, 30));
        if (entry.chips[index] === "Mega") await shot(page, `${name}-guildford-mega`);
      }
      await chips.nth(0).click(); await page.waitForTimeout(2500);
      entry.guildford = await measure(page);
      await shot(page, `${name}-guildford`);
      await boxes.nth(1).click(); await page.waitForTimeout(600);
      await page.getByRole("option", { name: "Tự chọn…" }).click(); await page.waitForTimeout(900);
      await shot(page, `${name}-tu-chon`);
      const sheet = page.getByRole("dialog").getByRole("group");
      for (const item of ["6×6×6", "7×7×7", "Megaminx", "FTO", "Square-1", "Clock", "2×2×2", "3×3×3", "4×4×4", "5×5×5", "Skewb"]) await sheet.getByRole("button", { name: item, exact: true }).click();
      await page.getByRole("button", { name: /^Dùng bộ/ }).click();
      await page.waitForTimeout(5000);
      entry.custom = await page.evaluate(() => localStorage.getItem("cfop-timer-relay"));
      entry.customChips = await chips.allTextContents();
      await shot(page, `${name}-bo-tu-chon`);
      await boxes.nth(0).click(); await page.waitForTimeout(600);
      await page.getByRole("option", { name: "3×3×3" }).click(); await page.waitForTimeout(2500);
      await shot(page, `${name}-ve-3x3`);
      await boxes.nth(0).click(); await page.waitForTimeout(600);
      await page.getByRole("option", { name: "Relay", exact: true }).click(); await page.waitForTimeout(2500);
      entry.backToRelay = await page.evaluate(() => localStorage.getItem("cfop-timer-relay"));
    } catch (error) {
      entry.failed = String(error).slice(0, 600);
      await shot(page, `${name}-loi`);
    }
    report.push(entry);
    await context.close();
  }
}
writeFileSync("shots/report.json", JSON.stringify(report, null, 1));
await browser.close();
