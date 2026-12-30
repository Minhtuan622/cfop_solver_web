import { expect, test, type Page } from "@playwright/test";

const movesText = (page: Page) => page.getByRole("main").getByText(/^\d+ nước/).first();

for (const puzzle of ["2×2", "3×3", "4×4"]) {
  test(`Rubik ảo ${puzzle}: hoàn tác bằng nút và Ctrl+Z trả khối về như trước`, async ({ page }) => {
    await page.setViewportSize({ width: 800, height: 900 });
    await page.goto("/play");
    await expect(page.locator(".interactive-cube-stage canvas").first()).toBeVisible({ timeout: 90_000 });
    if (puzzle !== "3×3") {
      await page.getByRole("main").getByRole("button", { name: "Tùy chọn" }).click();
      await page.getByRole("dialog").getByRole("radio", { name: new RegExp(`^${puzzle}`) }).click();
    }
    const undo = page.getByRole("button", { name: "Hoàn tác nước vừa xoay" });
    const pad = page.getByRole("group", { name: "Bàn nút xoay" });
    await expect(undo).toBeDisabled();
    await pad.getByRole("button", { name: "Xoay R", exact: true }).click();
    await pad.getByRole("button", { name: "Xoay U'", exact: true }).click();
    await expect(movesText(page)).toContainText("2 nước");
    await undo.click();
    await expect(movesText(page)).toContainText("1 nước");
    await page.keyboard.press("Control+z");
    await expect(movesText(page)).toContainText("0 nước");
    await expect(undo).toBeDisabled();
  });
}

test("Rubik ảo ở cửa sổ máy tính thấp: cả khối nằm trong màn hình", async ({ page }) => {
  for (const size of [{ width: 1024, height: 540 }, { width: 800, height: 541 }, { width: 1366, height: 650 }]) {
    await page.setViewportSize(size);
    await page.goto("/play");
    const canvas = page.locator(".interactive-cube-stage canvas").first();
    await expect(canvas).toBeVisible({ timeout: 90_000 });
    await expect(async () => {
      const box = (await canvas.boundingBox())!;
      expect(box.y + box.height, `${size.width}×${size.height}`).toBeLessThanOrEqual(size.height);
      expect(box.height).toBeGreaterThan(180);
    }).toPass({ timeout: 10_000 });
  }
});

test("Thư viện: tìm, mở luyện rồi Quay lại thấy đúng case ở đúng chỗ, còn từ khoá và bộ lọc", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/learn/catalog?set=cfop");
  const search = page.getByRole("searchbox", { name: "Tìm trường hợp" });
  await search.fill("perm");
  await page.getByRole("button", { name: "Bộ lọc" }).click();
  await page.getByRole("button", { name: "Tất cả trường hợp" }).click();
  await expect(page.getByRole("button", { name: "Chỉ chưa thuộc" })).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  const practice = page.getByRole("button", { name: "Luyện", exact: true }).nth(12);
  await practice.scrollIntoViewIfNeeded();
  await page.waitForTimeout(1000);
  const before = (await practice.boundingBox())!.y;
  await practice.click();
  await expect(page.getByRole("region", { name: "Trường hợp đang học" })).toBeVisible({ timeout: 60_000 });
  await page.goBack();
  await expect(search).toHaveValue("perm");
  await expect(async () => expect(Math.abs((await practice.boundingBox())!.y - before)).toBeLessThan(40)).toPass({ timeout: 10_000 });
  await page.getByRole("button", { name: /Bộ lọc/ }).click();
  await expect(page.getByRole("button", { name: "Chỉ chưa thuộc" })).toHaveAttribute("aria-pressed", "true");
});

test("Lộ trình: từ bài có khối 3D sang bộ giải rồi Quay lại vẫn đúng dòng đang đọc", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/learn");
  await page.evaluate(() => {
    localStorage.setItem("cfop-learn-track-v1", "444");
    sessionStorage.setItem("cfop-learn-open", "p4-centers");
  });
  await page.goto("/learn");
  const link = page.locator("#lesson-p4-centers a[href]").last();
  await expect(link).toBeVisible();
  await expect(page.locator("#lesson-p4-centers canvas").first()).toBeVisible({ timeout: 60_000 });
  await link.scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  const before = (await link.boundingBox())!.y;
  await link.click();
  await page.waitForURL(/\/learn\/solve/);
  await page.waitForTimeout(1000);
  await page.goBack();
  await expect(async () => expect(Math.abs((await link.boundingBox())!.y - before)).toBeLessThan(40)).toPass({ timeout: 15_000 });
});
