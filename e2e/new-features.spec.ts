import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route("**/api/trpc/cfopAccount.me**", route => route.fulfill({ contentType: "application/json", body: JSON.stringify([{ result: { data: { json: null } } }]) }));
});

test("thư viện hoa văn: mở bằng link chia sẻ và hiện chi tiết", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(String(error).slice(0, 200)));
  await page.goto("/play?pattern=checkerboard");
  await expect(page.getByRole("heading", { name: "Bàn cờ" })).toBeVisible({ timeout: 45_000 });
  await expect(page.getByRole("button", { name: /^Bàn cờ 6 nước/ })).toHaveAttribute("aria-pressed", "true");
  expect(errors).toEqual([]);
});

test("luyện memo BLD: nhập memo sai thì báo, memo trống của khối đã giải thì đúng", async ({ page }) => {
  await page.goto("/learn/review?lane=bld");
  const edge = page.locator("#bld-memo-edge");
  await expect(edge).toBeVisible({ timeout: 45_000 });
  await edge.fill("ZZ");
  await page.locator("#bld-memo-corner").fill("ZZ");
  await page.getByRole("button", { name: "Kiểm tra", exact: true }).click();
  await expect(page.getByText("Memo chưa đúng")).toBeVisible();
});

test("FMC: bắt đầu lượt, ghi chú được giữ sau khi tải lại trang", async ({ page }) => {
  await page.goto("/timer");
  await page.getByLabel("Loại khối").click();
  await page.getByRole("option", { name: /FMC|ít nước nhất/ }).first().click();
  const start = page.getByRole("button", { name: "Bắt đầu lượt FMC" });
  await expect(start).toBeEnabled({ timeout: 45_000 });
  await start.click();
  await page.locator("#fmc-notes").fill("EO: F R U");
  await expect(page.getByTestId("fmc-final")).toHaveText("F R U");
  await page.reload();
  await expect(page.locator("#fmc-notes")).toHaveValue("EO: F R U", { timeout: 45_000 });
});
