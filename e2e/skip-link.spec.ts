import { expect, test } from "@playwright/test";

test("nút Bỏ qua điều hướng chỉ hiện khi dùng bàn phím", async ({ page }) => {
  await page.goto("/learn/solve");
  const link = page.getByRole("link", { name: "Bỏ qua điều hướng" });
  const width = async () => (await link.boundingBox())?.width ?? 0;

  // Mới tải trang: ẩn (thu về 1px nhưng vẫn nằm trong thứ tự Tab).
  expect(await width()).toBeLessThan(5);

  // Nhấn Tab: hiện lên.
  await page.keyboard.press("Tab");
  await expect(link).toBeFocused();
  expect(await width()).toBeGreaterThan(100);
});
