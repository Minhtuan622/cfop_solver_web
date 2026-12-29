import { expect, test, type Locator, type Page } from "@playwright/test";

/** Ca tái hiện cho đợt sửa điều hướng và khung dùng chung (F02, F03, F11, F12, F13). */

/** Điểm giữa của phần tử có thật sự nhận được chuột/ngón tay không (không tự cuộn hộ). */
const receivesPointer = (target: Locator) =>
  target.evaluate(element => {
    const box = element.getBoundingClientRect();
    const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    return Boolean(hit && element.contains(hit));
  });

const focusInside = (page: Page, selector: string) =>
  page.evaluate(
    css => Boolean(document.activeElement && document.activeElement !== document.querySelector(css) && document.querySelector(css)?.contains(document.activeElement)),
    selector
  );

test.describe("Cài đặt khi chưa đăng nhập", () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test("liên kết tới nhóm cần đăng nhập vẫn có mục đang chọn và lời giải thích", async ({ page }) => {
    await page.goto("/settings?group=privacy");
    await expect(page.getByRole("tab", { name: "Riêng tư" })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("tabpanel")).toContainText("Đăng nhập để chỉnh Riêng tư");
    await page.getByRole("button", { name: "Về cài đặt lời giải" }).click();
    await expect(page.getByRole("tab", { name: "Lời giải" })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("tab")).toHaveCount(4);
  });
});

test.describe("Cài đặt trên điện thoại", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test("mở và thu nhóm tại chỗ mà không mất focus", async ({ page }) => {
    await page.goto("/settings");
    const header = page.getByRole("button", { name: "Bấm giờ", exact: true });
    await header.focus();
    await page.keyboard.press("Enter");
    await expect(header).toHaveAttribute("aria-expanded", "true");
    await expect(header).toBeFocused();
    await expect(page).toHaveURL(/group=timer/);
    await page.keyboard.press("Space");
    await expect(header).toHaveAttribute("aria-expanded", "false");
    await expect(header).toBeFocused();
    await expect(page).not.toHaveURL(/group=/);
  });

  test("bỏ, thêm và đặt lại mục thanh dưới vẫn giữ focus trong bảng", async ({ page }) => {
    await page.goto("/settings?group=appearance");
    await page.getByRole("button", { name: /Mục trên thanh điều hướng/ }).click();
    const dialog = page.getByRole("dialog", { name: "Mục trên thanh điều hướng" });
    for (const name of [/^Bỏ /, /^Đưa .* xuống/]) {
      const button = dialog.getByRole("button", { name }).first();
      await button.focus();
      await page.keyboard.press("Enter");
      await expect.poll(() => focusInside(page, '[role="dialog"]')).toBe(true);
    }
    const reset = dialog.getByRole("button", { name: "Về mặc định" });
    await reset.focus();
    await page.keyboard.press("Enter");
    await expect.poll(() => focusInside(page, '[role="dialog"]')).toBe(true);
    await expect(dialog.getByText("Đã về mặc định")).toHaveCount(1);
  });
});

test.describe("hộp thoại trên màn thấp", () => {
  test.use({ viewport: { width: 568, height: 320 }, hasTouch: true });

  test("cuộn tay tới được nút cuối của hộp Thêm khối", async ({ page }) => {
    await page.goto("/cubes");
    await page.getByRole("button", { name: "Thêm khối" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await dialog.hover();
    await page.mouse.wheel(0, 2000);
    await expect.poll(() => receivesPointer(dialog.getByRole("button", { name: "Lưu", exact: true }))).toBe(true);
  });

  test("cuộn tay tới được nút Xong của hộp bố cục bảng tin", async ({ page }) => {
    await page.goto("/community?layout=1");
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await dialog.hover();
    await page.mouse.wheel(0, 2000);
    await expect.poll(() => receivesPointer(dialog.getByRole("button", { name: "Xong" }))).toBe(true);
  });
});

test.describe("cột điều hướng trên cửa sổ thấp, chữ 200%", () => {
  test.use({ viewport: { width: 844, height: 390 } });

  test("mỗi lần Tab đều tới một mục nhìn thấy được", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("cfop-nav-style", "side");
      localStorage.setItem("cfop-nav-custom", JSON.stringify({ hidden: [], pinned: ["/learn/catalog", "/rooms", "/video"], tabs: null }));
    });
    await page.goto("/about");
    const rail = page.locator('nav[data-app-nav="left"]');
    await expect(rail).toBeVisible();
    await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
    await expect(rail).toHaveAttribute("data-rail-cramped", "");
    const items = rail.locator("a, button");
    const total = await items.count();
    await items.first().focus();
    for (let index = 0; index < total; index += 1) {
      const focused = page.locator(":focus");
      await expect.poll(() => receivesPointer(focused)).toBe(true);
      await page.keyboard.press("Tab");
    }
  });
});
