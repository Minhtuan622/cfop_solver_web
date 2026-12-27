import { expect, test, type Page } from "@playwright/test";

async function openKeyhole(page: Page, phone: boolean) {
  await page.addInitScript(() => localStorage.setItem("cfop-language", "vi"));
  await page.goto("/coach");
  await page.getByRole("button", { name: phone ? "Thêm" : "Tìm tính năng", exact: true }).click();
  const finder = page.getByRole("dialog", { name: phone ? "Các mục khác" : "Tìm tính năng" }).locator("[data-feature-finder]");
  await finder.getByRole("searchbox").fill("keyhole f2l");
  await expect(finder.getByRole("link")).toHaveCount(1);
  await finder.getByRole("link", { name: "Bài tập Keyhole F2L" }).click();
  await expect(page).toHaveURL(/\/learn\/keyhole\?example=fr$/);
  await expect(page.getByRole("heading", { name: "Bài tập Keyhole F2L" })).toBeVisible();
}

async function noOverflow(page: Page) {
  await expect(async () => {
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(2);
  }).toPass({ timeout: 10_000 });
}

test.describe("Keyhole on touch displays", () => {
  test.use({ viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true });
  test("Finder in three actions, verified replay, reverse/reset and lesson return", async ({ page }) => {
    await openKeyhole(page, true);
    const replay = page.getByRole("region", { name: "Mô phỏng Keyhole" });
    const controls = replay.getByRole("group", { name: "Mô phỏng Keyhole" });
    const next = controls.getByRole("button", { name: "Tiếp" });
    const prev = controls.getByRole("button", { name: "Trước" });
    const reset = controls.getByRole("button", { name: "Làm lại" });
    const progress = replay.getByRole("status");
    const slots = replay.getByRole("table", { name: "Trạng thái thực tế của từng slot" });
    for (const viewport of [{ width: 320, height: 640 }, { width: 844, height: 390 }, { width: 820, height: 1180 }]) {
      await page.setViewportSize(viewport);
      await noOverflow(page);
      expect((await next.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      expect((await next.boundingBox())!.width).toBeGreaterThanOrEqual(44);
    }
    await page.setViewportSize({ width: 320, height: 640 });
    await expect(progress).toContainText("Nước 0 / 5");
    await expect(prev).toBeDisabled();
    await next.tap();
    await expect(progress).toContainText("Nước 1 / 5");
    await expect(replay.getByText("Đang lệch", { exact: true })).toBeVisible();
    await replay.getByRole("group", { name: "Các nước Keyhole" }).getByRole("button", { name: "R'", exact: true }).tap();
    await expect(progress).toContainText("Nước 4 / 5");
    await expect(slots.getByRole("row", { name: /^FR / }).getByRole("cell").first()).toHaveText("Chưa đúng");
    await next.tap();
    await expect(progress).toContainText("Nước 5 / 5");
    await expect(replay.getByText("Đã thẳng", { exact: true })).toBeVisible();
    await expect(slots.getByRole("row", { name: /^FR / }).getByRole("cell", { name: "Đúng", exact: true })).toHaveCount(2);
    await expect(slots.getByRole("row", { name: /^FL / }).getByRole("cell", { name: "Chưa đúng", exact: true })).toHaveCount(2);
    await expect(replay.getByText(/chưa giải xong cả khối/)).toBeVisible();
    await expect(next).toBeDisabled();
    await prev.tap();
    await expect(progress).toContainText("Nước 4 / 5");
    await reset.tap();
    await expect(progress).toContainText("Nước 0 / 5");

    await page.getByRole("link", { name: "Về lộ trình học" }).tap();
    await expect(page).toHaveURL(/\/learn$/);
    const stage = page.getByRole("button", { name: /Xuống dưới 15 giây/ });
    if (await stage.getAttribute("aria-expanded") === "false") await stage.tap();
    const lesson = page.getByRole("button", { name: /Tận dụng slot còn trống/ });
    if (await lesson.getAttribute("aria-expanded") === "false") await lesson.tap();
    await page.getByRole("link", { name: "Mở bài tập Keyhole" }).tap();
    await expect(page).toHaveURL(/\/learn\/keyhole\?example=fr$/);
    await page.getByRole("link", { name: "Về lộ trình học" }).tap();
    await expect(page).toHaveURL(/\/learn$/);
    await expect(lesson).toHaveAttribute("aria-expanded", "true");
  });
});

test.describe("Keyhole on desktop", () => {
  test.use({ viewport: { width: 1440, height: 900 }, hasTouch: false });
  test("Finder route and keyboard step controls work in the desktop layout", async ({ page }) => {
    await openKeyhole(page, false);
    await noOverflow(page);
    const replay = page.getByRole("region", { name: "Mô phỏng Keyhole" });
    const next = replay.getByRole("group", { name: "Mô phỏng Keyhole" }).getByRole("button", { name: "Tiếp" });
    await next.focus();
    await page.keyboard.press("Enter");
    await expect(replay.getByRole("status")).toContainText("Nước 1 / 5");
    await page.getByRole("link", { name: "Về lộ trình học" }).click();
    await expect(page).toHaveURL(/\/learn$/);
  });
});
