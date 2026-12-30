import { expect, test } from "@playwright/test";

test("scramble tự nhập sai ký hiệu thì bị từ chối", async ({ page }) => {
  await page.goto("/timer");
  await page.locator("[data-page-options]").first().click();
  const own = page.getByRole("textbox", { name: "Scramble của bạn" });
  await own.fill("abc xyz123");
  await page.getByRole("button", { name: "Dùng", exact: true }).click();
  // Bị từ chối: lời nhắc hiện ra, chữ đã gõ còn nguyên để sửa.
  await expect(page.getByText("Đây không phải ký hiệu xoay.")).toBeVisible();
  await expect(own).toHaveValue("abc xyz123");
});

test("tên nội dung dài nằm trên một dòng ở ô chọn", async ({ page }) => {
  await page.goto("/timer");
  const select = page.getByRole("combobox", { name: "Kiểu giải" });
  const before = (await select.boundingBox())!.height;
  await select.click();
  await page.getByRole("option", { name: "MBLD", exact: true }).click();
  await expect(select).toContainText("MBLD");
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

test("giữ thời gian nhập tay và scramble nếu chưa ghi được lịch sử", async ({ page }) => {
  await page.goto("/timer?event=333&scramble=R+U+R%27");
  await page.getByRole("button", { name: "Tùy chọn", exact: true }).click();
  const options = page.getByRole("dialog", { name: "Tùy chọn" });
  const time = options.getByRole("textbox", { name: "Nhập thời gian" });
  await time.fill("12.347");
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    sessionStorage.setItem("test-fail-history-write", "yes");
    Storage.prototype.setItem = function(key, value) {
      if (this === localStorage && key === "cfop-solve-history-v1" && sessionStorage.getItem("test-fail-history-write")) {
        throw new DOMException("quota", "QuotaExceededError");
      }
      original.call(this, key, value);
    };
  });
  const before = await page.evaluate(() => localStorage.getItem("cfop-solve-history-v1"));
  await options.getByRole("button", { name: "Lưu lượt" }).click();
  await expect(page.getByText(/Không lưu được lịch sử vì bộ nhớ trình duyệt/)).toBeVisible();
  await expect(options).toBeVisible();
  await expect(time).toHaveValue("12.347");
  expect(await page.evaluate(() => localStorage.getItem("cfop-solve-history-v1"))).toBe(before);
  await page.evaluate(() => sessionStorage.removeItem("test-fail-history-write"));
  await options.getByRole("button", { name: "Lưu lượt" }).click();
  await expect(options).toBeHidden();
  const history = await page.evaluate(() => JSON.parse(localStorage.getItem("cfop-solve-history-v1") ?? "[]"));
  expect(history).toEqual([expect.objectContaining({
    eventId: "333", input: "R U R'", elapsedMs: 12347, inspectionMs: 0,
    source: "manual", penalty: "none", phaseSplits: [], moves: 0,
  })]);
  await page.getByRole("button", { name: "Tùy chọn", exact: true }).click();
  await expect(options.getByRole("textbox", { name: "Nhập thời gian" })).toHaveValue("");
});
