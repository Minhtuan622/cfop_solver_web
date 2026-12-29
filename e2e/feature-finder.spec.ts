import { expect, test } from "@playwright/test";

const layouts = [
  { name: "desktop", viewport: { width: 1440, height: 900 }, hasTouch: false, opener: "Tìm tính năng", dialog: "Tìm tính năng" },
  { name: "tablet narrow", viewport: { width: 768, height: 1024 }, hasTouch: true, opener: "Tìm tính năng", dialog: "Tìm tính năng" },
  { name: "tablet", viewport: { width: 1024, height: 768 }, hasTouch: true, opener: "Tìm tính năng", dialog: "Tìm tính năng" },
  { name: "phone narrow", viewport: { width: 320, height: 640 }, hasTouch: true, opener: "Thêm", dialog: "Các mục khác" },
  { name: "phone", viewport: { width: 390, height: 844 }, hasTouch: true, opener: "Thêm", dialog: "Các mục khác" },
] as const;

for (const layout of layouts) {
  test.describe(layout.name, () => {
    test.use({ viewport: layout.viewport, hasTouch: layout.hasTouch });
    test("mọi trang có lối tắt, tìm rồi mở công cụ trong ba thao tác", async ({ page }) => {
      await page.goto("/coach");
      const opener = page.getByRole("button", { name: layout.opener, exact: true });
      await expect(opener).toBeVisible();
      await opener.click(); // 1: open finder / More
      const dialog = page.getByRole("dialog", { name: layout.dialog });
      const catalogue = dialog.locator("[data-feature-finder]");
      await expect(catalogue.getByRole("link", { name: "So sánh hai người" })).toBeVisible();
      expect(await dialog.evaluate(element => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(2);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(2);
      await catalogue.getByRole("searchbox").fill("sao luu cstimer"); // 2: find
      await expect(catalogue.getByRole("link")).toHaveCount(1);
      await catalogue.getByRole("link", { name: "Sao lưu và nhập/xuất kết quả" }).click(); // 3: go
      await expect(page).toHaveURL(/\/history\?backup$/);
      await expect(page.getByRole("button", { name: /Nhập JSON/ })).toBeVisible();
      // Focus đi theo trang mới thay vì ở lại nút đã mở bảng.
      await expect(page.locator("#main-content h1").first()).toBeFocused();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(2);
    });
  });
}
