import { chromium } from "@playwright/test";

const browser = await chromium.launch({ ignoreDefaultArgs: ["--hide-scrollbars"] });
const BASE = "http://127.0.0.1:4173";
const desk = (width, height = 768) => ({ viewport: { width, height } });
const tablet = (width, height) => ({ viewport: { width, height }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });

async function step(name, style, position, custom, options, path) {
  const context = await browser.newContext({ serviceWorkers: "block", locale: "vi-VN", timezoneId: "Asia/Ho_Chi_Minh", ...options });
  await context.addInitScript(([value, side, items]) => {
    localStorage.setItem("cfop-language", "vi");
    localStorage.setItem("cfop-nav-style", value);
    if (side) localStorage.setItem("cfop-tablet-nav-position", side);
    if (items) localStorage.setItem("cfop-nav-custom", items);
  }, [style, position, custom ? JSON.stringify(custom) : null]);
  const page = await context.newPage();
  page.on("pageerror", error => console.log(`${name}: ${error.message}`));
  try {
    await page.goto(`${BASE}${path}`);
    const nav = page.locator("[data-app-nav]").first();
    await nav.waitFor({ timeout: 90000 });
    await page.waitForTimeout(3000);
    await page.screenshot({ path: `shots/${name}.png` });
    // Cột dọc có phải cuộn không, nút tài khoản có nằm trong màn không, nhãn nào bị cắt.
    const info = await nav.evaluate(el => {
      const account = [...el.querySelectorAll("button")].at(-1)?.getBoundingClientRect();
      const cut = [...el.querySelectorAll("span")].filter(s => (s.scrollWidth > s.clientWidth + 1 || s.scrollHeight > s.clientHeight + 1) && s.clientWidth > 1).map(s => s.textContent);
      const scrollers = [el, ...el.querySelectorAll("div")].filter(n => getComputedStyle(n).overflowY === "auto").map(n => n.scrollHeight - n.clientHeight);
      return { height: Math.round(el.getBoundingClientRect().height), hidden: scrollers, accountBottom: Math.round(account?.bottom ?? -1), view: window.innerHeight, cut };
    });
    console.log(`${name}: ${JSON.stringify(info)}`);
  } catch (error) {
    console.log(`${name}: LOI ${error.message.split("\n")[0]}`);
    await page.screenshot({ path: `shots/loi-${name}.png` });
  }
  await context.close();
}

const SOME = { hidden: ["fun", "community"], pinned: ["/history", "/play"], tabs: null };
const LONG = { hidden: [], pinned: ["/learn/catalog", "/rooms", "/video"], tabs: null };

await step("pc-cot-trai-mac-dinh", "side", null, null, desk(1366), "/history");
await step("pc-cot-trai-ghim-3", "side", null, LONG, desk(1366), "/history");
await step("pc-cot-trai-hep-ghim-3", "side", null, LONG, desk(1024), "/history");
await step("tab-trai-chinh", "classic", "left", SOME, tablet(1180, 820), "/history");
await step("tab-phai-ghim-3", "classic", "right", LONG, tablet(820, 1180), "/history");
await step("tab-trai-ngang-ghim-3", "classic", "left", LONG, tablet(1024, 768), "/history");
await step("tab-tren-doc-ghim-3", "classic", "top", LONG, tablet(820, 1180), "/history");
await step("tab-duoi-doc-ghim-3", "center", "bottom", LONG, tablet(820, 1180), "/history");

await browser.close();
