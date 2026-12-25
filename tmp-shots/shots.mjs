import { chromium } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";

const BASE = "http://127.0.0.1:3000";
mkdirSync("shots", { recursive: true });
const report = { errors: [] };
const browser = await chromium.launch();

async function open(phone) {
  const context = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 900 }, locale: "vi-VN", isMobile: phone, hasTouch: phone });
  await context.addInitScript(() => {
    localStorage.setItem("cfop-language", "vi");
    localStorage.setItem("cfop-experience-v1", "fast");
  });
  const page = await context.newPage();
  page.on("pageerror", error => report.errors.push(String(error)));
  return { context, page };
}
const go = async (page, path) => {
  await page.goto(BASE + path, { waitUntil: "networkidle", timeout: 120_000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1500);
};
const shot = (page, name, full = true) => page.screenshot({ path: `shots/${name}.jpg`, type: "jpeg", quality: 82, fullPage: full });
const api = (page, path) => page.evaluate(async path => (await fetch(path)).json(), path);
const login = page => page.evaluate(async () => (await fetch("/api/trpc/cfopAccount.login", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ json: { email: "demo+001@cfop-demo.test", password: "DemoPass123!" } }) })).status);

for (const phone of [false, true]) {
  const name = phone ? "dien-thoai" : "may-tinh";
  const { context, page } = await open(phone);
  await go(page, "/awards");
  await shot(page, `${name}-web-trao`);
  report[`${name}-login`] = await login(page);
  await go(page, "/awards?tab=vote");
  if (!phone) {
    await page.getByRole("button", { name: "Đề cử người khác" }).nth(2).click();
    await page.getByRole("dialog").getByRole("searchbox").fill("Nguyễn");
    await page.waitForTimeout(1500);
    await shot(page, `${name}-de-cu`, false);
    await page.getByRole("dialog").getByRole("button", { name: "Bầu" }).first().click();
    await page.waitForTimeout(1500);
    await page.keyboard.press("Escape");
    await go(page, "/awards?tab=vote");
    await page.getByRole("button", { name: "Bầu" }).first().click();
    await page.waitForTimeout(2000);
  }
  await shot(page, `${name}-binh-chon`);
  report[`${name}-current`] = await api(page, "/api/trpc/awards.current");
  await context.close();
}

execFileSync("pnpm", ["exec", "tsx", "tmp-shots/finalize.mts"], { stdio: "inherit" });

for (const phone of [false, true]) {
  const name = phone ? "dien-thoai" : "may-tinh";
  const { context, page } = await open(phone);
  await go(page, "/awards?tab=hall");
  await shot(page, `${name}-vinh-danh`);
  report.hall = await api(page, "/api/trpc/awards.hall");
  const winner = report.hall?.result?.data?.json?.[0]?.winners?.[0]?.accountId;
  if (winner) {
    await go(page, `/community/u/${winner}`);
    await shot(page, `${name}-trang-ca-nhan`, false);
  }
  if (phone) {
    await go(page, "/awards");
    await page.getByRole("button", { name: "Thêm" }).last().click();
    await page.waitForTimeout(800);
    await shot(page, `${name}-menu`, false);
  }
  await context.close();
}
writeFileSync("shots/report.json", JSON.stringify(report, null, 1));
await browser.close();
