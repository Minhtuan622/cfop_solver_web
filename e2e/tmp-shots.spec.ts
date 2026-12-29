import { test, type Page } from "@playwright/test";

const SHOTS = process.env.SHOTS ?? "sau";
const DIR = "shots";
const FOLLOW = "/learn/solve?k=cfop&s=R+U+R%27+U%27+L2+D+F2+U+R2+B%27+L+F%27";

async function shot(page: Page, name: string) {
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${DIR}/${SHOTS}-${name}.png` });
}

type Case = { name: string; width: number; height: number; touch: boolean; path: string; prepare?: (page: Page) => Promise<void> };

const paint = async (page: Page) => {
  await page.getByRole("button", { name: /CFOP/ }).first().click();
  await page.getByText("Tô màu", { exact: true }).first().click();
  await page.locator("[data-sticker]").first().waitFor({ timeout: 60_000 });
  await page.locator("[data-sticker]").first().scrollIntoViewIfNeeded();
};
const follow = async (page: Page) => {
  await page.getByTestId("follow-moves").waitFor({ timeout: 120_000 });
  await page.waitForTimeout(2000);
};
const cube = async (page: Page) => {
  await page.locator(".interactive-cube-stage canvas").first().waitFor({ timeout: 90_000 });
};

const cases: Case[] = [
  { name: "trang-chu-dt", width: 390, height: 844, touch: true, path: "/" },
  { name: "lo-trinh-dt", width: 390, height: 844, touch: true, path: "/learn" },
  { name: "to-mau-dt320", width: 320, height: 568, touch: true, path: "/learn/solve", prepare: paint },
  { name: "lam-theo-dt320", width: 320, height: 568, touch: true, path: FOLLOW, prepare: follow },
  { name: "rubik-ao-ngang", width: 767, height: 360, touch: true, path: "/play", prepare: cube },
  { name: "trang-chu-mt", width: 1440, height: 900, touch: false, path: "/" },
  { name: "lo-trinh-mt", width: 1440, height: 900, touch: false, path: "/learn" },
  { name: "to-mau-mt", width: 1440, height: 900, touch: false, path: "/learn/solve", prepare: paint },
  { name: "lam-theo-mt", width: 1440, height: 900, touch: false, path: FOLLOW, prepare: follow },
];

for (const item of cases) {
  test(item.name, async ({ browser }) => {
    test.setTimeout(240_000);
    const context = await browser.newContext({
      viewport: { width: item.width, height: item.height },
      hasTouch: item.touch,
      isMobile: item.touch,
      locale: "vi-VN",
      baseURL: "http://127.0.0.1:3000",
    });
    const page = await context.newPage();
    await page.goto(item.path);
    await page.waitForLoadState("networkidle").catch(() => {});
    if (item.prepare) await item.prepare(page).catch(error => console.log(item.name, String(error).slice(0, 300)));
    await shot(page, item.name);
    await context.close();
  });
}
