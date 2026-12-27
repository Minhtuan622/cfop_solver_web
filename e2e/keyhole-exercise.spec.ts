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

async function expectExerciseLayout(page: Page, sideBySide: boolean) {
  await expect(async () => {
    const { visual, details } = await page.locator("[data-f2l-replay-visual]").evaluate(element => {
      const sibling = element.parentElement!.querySelector("[data-f2l-replay-details]")!;
      const rect = (node: Element) => {
        const { x, y, width, height } = node.getBoundingClientRect();
        return { x, y, width, height };
      };
      return { visual: rect(element), details: rect(sibling) };
    });
    expect(visual.width).toBeGreaterThan(0);
    expect(details.width).toBeGreaterThan(0);
    if (sideBySide) {
      expect(visual.x + visual.width).toBeLessThanOrEqual(details.x + 2);
      expect(details.width).toBeGreaterThan(visual.width);
    } else {
      expect(Math.abs(visual.x - details.x)).toBeLessThanOrEqual(2);
      expect(details.y).toBeGreaterThanOrEqual(visual.y + visual.height - 2);
    }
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
      await expectExerciseLayout(page, viewport.width >= 768);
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

test.describe("Pseudo F2L on touch displays", () => {
  test.use({ viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true });
  test("Finder in three actions, both slots restored and variant switches reset", async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem("cfop-language", "vi"));
    await page.goto("/coach");
    await page.getByRole("button", { name: "Thêm", exact: true }).tap();
    const finder = page.getByRole("dialog", { name: "Các mục khác" }).locator("[data-feature-finder]");
    await finder.getByRole("searchbox").fill("pseudo f2l");
    await expect(finder.getByRole("link")).toHaveCount(1);
    await finder.getByRole("link", { name: "Bài tập Pseudo F2L: hai slot" }).tap();
    await expect(page).toHaveURL(/\/learn\/keyhole\?example=pseudo$/);
    const replay = page.getByRole("region", { name: "Mô phỏng Pseudo F2L" });
    const controls = replay.getByRole("group", { name: "Mô phỏng Pseudo F2L" });
    for (const viewport of [{ width: 320, height: 640 }, { width: 844, height: 390 }, { width: 820, height: 1180 }, { width: 1440, height: 900 }]) {
      await page.setViewportSize(viewport);
      await noOverflow(page);
      await expectExerciseLayout(page, viewport.width >= 768);
      for (const button of await replay.getByRole("button").all()) {
        const box = (await button.boundingBox())!;
        expect(box.width).toBeGreaterThanOrEqual(44);
        expect(box.height).toBeGreaterThanOrEqual(44);
      }
    }
    await replay.getByRole("group", { name: "Các nước Pseudo F2L" }).getByRole("button", { name: "R'", exact: true }).click();
    await expect(replay.getByRole("status")).toContainText("Nước 4 / 5");
    await controls.getByRole("button", { name: "Tiếp" }).click();
    const table = replay.getByRole("table");
    for (const slot of ["FR", "FL"]) {
      await expect(table.getByRole("row", { name: new RegExp("^" + slot + " ") }).getByRole("cell", { name: "Đúng", exact: true })).toHaveCount(2);
    }
    await expect(replay.getByText(/tầng cuối vẫn chưa giải/)).toBeVisible();
    await page.getByRole("link", { name: "Mở bài tập Keyhole" }).click();
    await expect(page.getByRole("heading", { name: "Bài tập Keyhole F2L" })).toBeVisible();
    await expect(page.getByRole("status")).toContainText("Nước 0 / 5");
  });
});

test.describe("Keyhole on desktop", () => {
  test.use({ viewport: { width: 1440, height: 900 }, hasTouch: false });
  test("Finder route and keyboard step controls work in the desktop layout", async ({ page }) => {
    await openKeyhole(page, false);
    await noOverflow(page);
    await expectExerciseLayout(page, true);
    const replay = page.getByRole("region", { name: "Mô phỏng Keyhole" });
    const next = replay.getByRole("group", { name: "Mô phỏng Keyhole" }).getByRole("button", { name: "Tiếp" });
    await next.focus();
    await page.keyboard.press("Enter");
    await expect(replay.getByRole("status")).toContainText("Nước 1 / 5");
    await page.getByRole("link", { name: "Về lộ trình học" }).click();
    await expect(page).toHaveURL(/\/learn$/);
  });
});
