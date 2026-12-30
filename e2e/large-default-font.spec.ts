import { expect, test } from "@playwright/test";

/** Cỡ chữ mặc định của trình duyệt là 32px: mốc bố cục trong CSS (rem) đổi theo, thanh điều hướng phải đổi cùng. */
test.use({ launchOptions: { args: ["--blink-settings=defaultFontSize=32"] }, viewport: { width: 1280, height: 720 } });

for (const route of ["/timer", "/learn/catalog", "/settings"]) {
  test(`${route}: nội dung còn quá nửa màn hình, không bị thanh điều hướng đẩy xuống`, async ({ page }) => {
    await page.goto(route);
    // Tự kiểm điều kiện thử: cỡ chữ gốc là 32px và mốc 48rem (1536px) không khớp ở 1280px.
    expect(await page.evaluate(() => [getComputedStyle(document.documentElement).fontSize, matchMedia("(min-width: 48rem)").matches])).toEqual(["32px", false]);
    await expect(page.locator("header[data-app-nav]")).toHaveCount(0);
    await expect(page.locator("[data-bottom-tabbar]")).toBeVisible();
    const top = await page.getByRole("main").evaluate(node => node.getBoundingClientRect().top);
    expect(top).toBeLessThan(120);
  });
}
