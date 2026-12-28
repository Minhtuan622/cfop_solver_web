import { chromium, devices } from "@playwright/test";

const browser = await chromium.launch();
const BASE = "http://127.0.0.1:4173";
const phone = width => ({ ...devices["Pixel 7"], viewport: { width, height: 844 } });
const desk = width => ({ viewport: { width, height: 768 } });

async function open(style, custom, options) {
  const context = await browser.newContext({ serviceWorkers: "block", locale: "vi-VN", timezoneId: "Asia/Ho_Chi_Minh", ...options });
  await context.addInitScript(([value, items]) => {
    localStorage.setItem("cfop-language", "vi");
    localStorage.setItem("cfop-nav-style", value);
    if (items) localStorage.setItem("cfop-nav-custom", items);
  }, [style, custom ? JSON.stringify(custom) : null]);
  const page = await context.newPage();
  page.on("pageerror", error => console.log(`${style}: ${error.message}`));
  return { context, page };
}

async function step(name, style, custom, options, path, run) {
  const { context, page } = await open(style, custom, options);
  try {
    await page.goto(`${BASE}${path}`);
    await page.getByRole("navigation", { name: "Điều hướng chính" }).first().waitFor({ timeout: 90000 });
    await page.waitForTimeout(2500);
    await run(page);
    await shot(page, name);
    // Đo tràn ngang, để biết khi nhìn ảnh.
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const header = await page.evaluate(() => document.querySelector("header[data-app-nav]")?.getBoundingClientRect().height ?? null);
    console.log(`${name}: tran ${over}, header ${header}`);
  } catch (error) {
    console.log(`${name}: LOI ${error.message.split("\n")[0]}`);
    await shot(page, `loi-${name}`);
  }
  await context.close();
}

const shot = async (page, name) => {
  await page.waitForTimeout(900);
  await page.screenshot({ path: `shots/${name}.png` });
};

const none = async () => {};
const editor = async page => {
  await page.getByRole("button", { name: "Tùy chỉnh", exact: true }).click();
  await page.getByRole("dialog", { name: "Mục trên thanh điều hướng" }).waitFor();
};
const phoneEditor = async page => {
  await page.getByRole("button", { name: /^Mục trên thanh điều hướng/ }).tap();
  await page.getByRole("dialog", { name: "Mục trên thanh điều hướng" }).waitFor();
};

const WIDE = { hidden: ["fun", "community"], pinned: ["/history", "/play"], tabs: null };
const MOST = { hidden: [], pinned: ["/learn/catalog", "/history", "/rooms"], tabs: null };
const PHONE = { hidden: [], pinned: [], tabs: ["/", "/daily", "/timer", "/learn/solve"] };
const LONG = { hidden: [], pinned: [], tabs: ["/rooms", "/learn/catalog", "/competition", "/recap"] };

await step("may-tinh-mac-dinh", "classic", null, desk(1366), "/", none);
await step("may-tinh-cai-dat", "classic", null, desk(1366), "/settings?group=appearance", async page => {
  await page.getByText("Mục trên thanh điều hướng").first().scrollIntoViewIfNeeded();
});
await step("may-tinh-bang-chon", "classic", WIDE, desk(1366), "/settings?group=appearance", editor);
await step("may-tinh-da-chinh", "classic", WIDE, desk(1366), "/history", none);
await step("may-tinh-hep-ghim-3", "classic", MOST, desk(1024), "/history", none);
await step("may-tinh-hep-ghim-3-giua", "center", MOST, desk(1024), "/timer", none);
await step("may-tinh-cot-trai", "side", WIDE, desk(1366), "/play", none);
await step("dien-thoai-cai-dat", "classic", null, phone(390), "/settings?group=appearance", async page => {
  await page.getByRole("button", { name: /^Mục trên thanh điều hướng/ }).scrollIntoViewIfNeeded();
});
await step("dien-thoai-bang-chon", "classic", null, phone(390), "/settings?group=appearance", phoneEditor);
await step("dien-thoai-bang-chon-cuoi", "classic", PHONE, phone(390), "/settings?group=appearance", async page => {
  await phoneEditor(page);
  await page.getByRole("button", { name: "Về mặc định" }).scrollIntoViewIfNeeded();
});
await step("dien-thoai-da-chinh", "center", PHONE, phone(390), "/timer", none);
await step("dien-thoai-da-chinh-gon", "classic", PHONE, phone(390), "/daily", none);
await step("dien-thoai-hep-ten-dai", "classic", LONG, phone(320), "/", none);
await step("dien-thoai-them", "classic", PHONE, phone(390), "/", async page => {
  await page.getByRole("button", { name: /^Thêm/ }).tap();
  await page.getByRole("dialog", { name: "Các mục khác" }).waitFor();
});

await browser.close();
