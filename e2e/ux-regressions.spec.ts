import { expect, test, type Page } from "@playwright/test";

/** Những lỗi giao diện đã sửa ở các đợt 65 đến 80, giữ để không quay lại. */

const PHONE = { width: 390, height: 844 };

/** Máy chủ giả: chưa đăng nhập, mọi dữ liệu khác đều lỗi. */
async function brokenServer(page: Page) {
  await page.route("**/api/trpc/**", async route => {
    const names = new URL(route.request().url()).pathname.replace(/^.*\/api\/trpc\//, "").split(",");
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(
        names.map(name =>
          name === "cfopAccount.me"
            ? { result: { data: { json: null } } }
            : { error: { json: { message: "x", code: -32603, data: { code: "INTERNAL_SERVER_ERROR", httpStatus: 500 } } } }
        )
      ),
    });
  });
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize(PHONE);
  await brokenServer(page);
});

test("Kết quả chưa có lượt nào dẫn tới trang Bấm giờ", async ({ page }) => {
  await page.goto("/history");
  await page.getByRole("main").getByRole("link", { name: "Bấm giờ" }).click();
  await expect(page).toHaveURL(/\/timer$/);
});

test("Lịch giải tải hỏng chỉ hiện một thông báo lỗi", async ({ page }) => {
  await page.goto("/wca");
  const error = page.getByText("Không thể tải dữ liệu WCA. Hãy thử lại.");
  await expect(error.first()).toBeVisible();
  await expect(error).toHaveCount(1);
});

test("Trang chủ trên điện thoại giữ số liệu trên một hàng", async ({ page }) => {
  await page.addInitScript(() => {
    const now = Date.now();
    const entries = Array.from({ length: 12 }, (_, index) => ({
      id: `s${index}`, createdAt: now - index * 60_000, eventId: "333", input: "R U", inputKind: "scramble",
      elapsedMs: 12_000 + index * 100, inspectionMs: 0, penalty: "none", solution: "", moves: 0, note: "", tags: [], phaseSplits: [],
    }));
    localStorage.setItem("cfop-solve-history-v1", JSON.stringify(entries));
  });
  await page.goto("/");
  const stats = page.getByRole("main").locator("dl > div");
  await expect(stats.first()).toBeVisible();
  const tops = await stats.evaluateAll(items => items.map(item => Math.round(item.getBoundingClientRect().top)));
  expect(tops.length).toBeGreaterThan(1);
  expect(new Set(tops).size).toBe(1);
});

test("Câu hỏi thường gặp gập lại, bấm mới mở", async ({ page }) => {
  await page.goto("/guide/faq");
  const first = page.getByRole("main").locator("details").first();
  await expect(first.locator("p")).toBeHidden();
  await first.locator("summary").click();
  await expect(first.locator("p")).toBeVisible();
});
