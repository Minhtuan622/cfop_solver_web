import { chromium, devices } from "@playwright/test";

const browser = await chromium.launch();
const BASE = "http://127.0.0.1:4173";

async function open(style, options) {
  const context = await browser.newContext({ serviceWorkers: "block", locale: "vi-VN", timezoneId: "Asia/Ho_Chi_Minh", ...options });
  await context.addInitScript(value => {
    localStorage.setItem("cfop-language", "vi");
    localStorage.setItem("cfop-nav-style", value);
  }, style);
  const page = await context.newPage();
  page.on("pageerror", error => console.log(`${style}: ${error.message}`));
  return { context, page };
}

async function step(name, run) {
  try {
    await run();
  } catch (error) {
    console.log(`${name}: ${error.message.split("\n")[0]}`);
  }
}

const shot = async (page, name) => {
  await page.waitForTimeout(900);
  await page.screenshot({ path: `shots/${name}.png` });
};

const MENU = { classic: "Thi đấu", center: "Khác", side: "Thi đấu" };

for (const style of ["classic", "center", "side"]) {
  for (const [label, viewport] of [["may-tinh", { width: 1366, height: 768 }], ["may-tinh-hep", { width: 1024, height: 768 }]]) {
    await step(`${style} ${label}`, async () => {
      const { context, page } = await open(style, { viewport });
      await page.goto(`${BASE}/`);
      await page.getByRole("navigation", { name: "Điều hướng chính" }).waitFor({ timeout: 90000 });
      await page.waitForTimeout(2500);
      await shot(page, `${style}-${label}`);
      await page.getByRole("button", { name: MENU[style], exact: true }).click();
      await shot(page, `${style}-${label}-menu`);
      await page.keyboard.press("Escape");
      await page.goto(`${BASE}/timer`);
      await page.waitForTimeout(2500);
      await shot(page, `${style}-${label}-bam-gio`);
      await context.close();
    });
  }
  await step(`${style} dien-thoai`, async () => {
    const { context, page } = await open(style, { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } });
    await page.goto(`${BASE}/`);
    const bar = page.getByRole("navigation", { name: "Điều hướng chính" });
    await bar.waitFor({ timeout: 90000 });
    await page.waitForTimeout(2500);
    await shot(page, `${style}-dien-thoai`);
    await page.goto(`${BASE}/timer`);
    await page.waitForTimeout(2500);
    await shot(page, `${style}-dien-thoai-bam-gio`);
    await bar.getByRole("button", { name: "Thêm" }).tap();
    await page.getByRole("dialog", { name: "Các mục khác" }).waitFor();
    if (style === "side") await page.getByRole("button", { name: "Thi đấu", exact: true }).tap();
    await shot(page, `${style}-dien-thoai-them`);
    await context.close();
  });
}

await step("cai-dat", async () => {
  const { context, page } = await open("classic", { viewport: { width: 1366, height: 768 } });
  await page.goto(`${BASE}/settings`);
  await page.getByRole("tab", { name: "Giao diện" }).click();
  await page.getByRole("group", { name: "Kiểu thanh điều hướng" }).scrollIntoViewIfNeeded();
  await shot(page, "cai-dat-may-tinh");
  await context.close();
});

await browser.close();
