import { expect, test } from "@playwright/test";

test("scramble tự nhập sai ký hiệu thì bị từ chối", async ({ page }) => {
  await page.goto("/timer");
  await page.locator("[data-page-options]").first().click();
  const own = page.getByRole("textbox", { name: "Nhập scramble của bạn" });
  await own.fill("abc xyz123");
  await page.getByRole("button", { name: "Dùng", exact: true }).click();
  // Bị từ chối: lời nhắc hiện ra, chữ đã gõ còn nguyên để sửa.
  await expect(page.getByText("Đây không phải ký hiệu xoay.")).toBeVisible();
  await expect(own).toHaveValue("abc xyz123");
});

test("tên nội dung dài nằm trên một dòng ở ô chọn", async ({ page }) => {
  await page.goto("/timer");
  const select = page.getByRole("combobox", { name: "Loại khối" });
  const before = (await select.boundingBox())!.height;
  await select.click();
  await page.getByRole("option", { name: /FMC|Fewest/ }).click();
  await expect(select).toContainText(/FMC|Fewest/);
  expect((await select.boundingBox())!.height).toBeLessThanOrEqual(before + 1);
});

test("điện thoại nằm ngang: đầu trang giải không chiếm chỗ", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 844, height: 390 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await page.goto("/learn/solve");
  await page.getByRole("button", { name: /^3×3 BLD/ }).click();
  const title = page.getByRole("heading", { level: 1 });
  expect((await title.boundingBox())!.height).toBeLessThanOrEqual(36);
  await expect(title.locator("xpath=following-sibling::p")).toBeHidden();
  await context.close();
});
