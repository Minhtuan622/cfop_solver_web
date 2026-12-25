import { chromium } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";

const BASE = "http://127.0.0.1:3000";
const PHASE = process.env.PHASE;
mkdirSync("shots", { recursive: true });
const report = existsSync("shots/report.json") ? JSON.parse(readFileSync("shots/report.json", "utf8")) : { errors: [] };
const browser = await chromium.launch();

async function open(phone) {
  const context = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 900 }, locale: "vi-VN", isMobile: phone, hasTouch: phone });
  await context.addInitScript(() => {
    localStorage.setItem("cfop-language", "vi");
    localStorage.setItem("cfop-experience-v1", "fast");
  });
  const page = await context.newPage();
  if (PHASE === "voting") await page.clock.setFixedTime(new Date("2027-01-03T05:00:00Z"));
  page.on("pageerror", error => report.errors.push(String(error)));
  return { context, page };
}
const go = async (page, path) => {
  await page.goto(BASE + path, { waitUntil: "networkidle", timeout: 120_000 });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1500);
};
const shot = (page, name, full = true) => page.screenshot({ path: `shots/${name}.jpg`, type: "jpeg", quality: 80, fullPage: full });
const get = (page, path) => page.evaluate(async path => (await fetch(path)).json(), path);
const post = (page, procedure, input) => page.evaluate(async ([procedure, input]) => (await fetch(`/api/trpc/${procedure}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ json: input }) })).status, [procedure, input]);
const login = page => post(page, "cfopAccount.login", { email: "demo+001@cfop-demo.test", password: "DemoPass123!" });

if (PHASE === "before") {
  const { context, page } = await open(false);
  await go(page, "/awards");
  report.login = await login(page);
  // Một đề cử thêm qua giao diện để thử hộp thoại, phần còn lại gọi thẳng API.
  await go(page, "/awards?tab=vote");
  await page.getByRole("button", { name: "Thêm đề cử" }).first().click();
  await page.getByRole("dialog").getByRole("textbox", { name: "Tên đề cử" }).fill("Cuber mẫu A");
  await page.getByRole("dialog").getByRole("textbox", { name: "Lý do, một dòng" }).fill("Phá kỷ lục quốc gia 3x3");
  await shot(page, "may-tinh-them-de-cu", false);
  await page.getByRole("dialog").getByRole("button", { name: "Lưu đề cử" }).click();
  await page.waitForTimeout(1500);
  const samples = [["cuber", "Cuber mẫu B"], ["vncuber", "VĐV mẫu C"], ["vncuber", "VĐV mẫu D"], ["breakthrough", "Cuber mẫu E"], ["creator", "Kênh mẫu F"], ["moment", "Lượt giải mẫu G"], ["cube3x3", "Cube mẫu H"], ["cube3x3", "Cube mẫu I"], ["cube2x2", "Cube mẫu K"]];
  report.add = [];
  for (const [category, name] of samples) report.add.push(await post(page, "awards.addNominee", { category, name, note: "Đề cử ví dụ cho ảnh chụp", url: "" }));
  await go(page, "/awards?tab=vote");
  await shot(page, "may-tinh-binh-chon-truoc-1-1");
  await go(page, "/awards");
  await shot(page, "may-tinh-web-trao");
  report.current = await get(page, "/api/trpc/awards.current");
  await context.close();
  const phone = await open(true);
  await go(phone.page, "/awards");
  await shot(phone.page, "dien-thoai-web-trao");
  await go(phone.page, "/awards?tab=vote");
  await shot(phone.page, "dien-thoai-binh-chon-truoc-1-1");
  await phone.context.close();
} else {
  for (const phone of [false, true]) {
    const name = phone ? "dien-thoai" : "may-tinh";
    const { context, page } = await open(phone);
    await go(page, "/awards");
    await login(page);
    await go(page, "/awards?tab=vote");
    if (!phone) {
      await page.getByRole("button", { name: "Bầu", exact: true }).first().click();
      await page.waitForTimeout(1500);
    }
    await shot(page, `${name}-binh-chon-dang-mo`);
    await context.close();
  }
  execFileSync("pnpm", ["exec", "tsx", "tmp-shots/finalize.mts"], { stdio: "inherit" });
  for (const phone of [false, true]) {
    const name = phone ? "dien-thoai" : "may-tinh";
    const { context, page } = await open(phone);
    await go(page, "/awards?tab=hall");
    await shot(page, `${name}-vinh-danh`);
    report.hall = await get(page, "/api/trpc/awards.hall");
    const winner = report.hall?.result?.data?.json?.[0]?.winners?.find(row => row.accountId)?.accountId;
    if (winner) {
      await go(page, `/community/u/${winner}`);
      await shot(page, `${name}-trang-ca-nhan`, false);
    }
    await context.close();
  }
}
writeFileSync("shots/report.json", JSON.stringify(report, null, 1));
await browser.close();
