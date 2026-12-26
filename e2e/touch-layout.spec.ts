import { expect, test, type Page } from "@playwright/test";

const INTERACTIVE =
  'a[href],button,[role=button],[role=tab],[role=switch],input:not([type=hidden]),select,textarea,summary,[role=menuitem]';

async function undersizedTargets(page: Page) {
  return page.evaluate(selector => {
    const found: string[] = [];
    for (const element of document.querySelectorAll(selector)) {
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      if (rect.width === 0 || rect.height === 0 || style.visibility === "hidden" || style.display === "none") continue;
      if (element.closest(".sr-only, [data-sonner-toaster]")) continue;
      if (element.matches("a.sr-only") || (rect.width <= 2 && rect.height <= 2)) continue;
      if (rect.height < 43.5 || rect.width < 43.5) {
        const label = (element.getAttribute("aria-label") || element.textContent || "").trim().slice(0, 24);
        found.push(`${element.tagName.toLowerCase()}:${label} ${Math.round(rect.width)}x${Math.round(rect.height)}`);
      }
    }
    return found;
  }, INTERACTIVE);
}

test.describe("điện thoại cảm ứng", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("thanh tab dưới thay cho thanh điều hướng, Thêm mở sheet", async ({ page }) => {
    await page.goto("/learn/solve");
    const tabs = page.getByRole("navigation", { name: "Điều hướng chính" });
    await expect(tabs).toBeVisible();
    for (const name of ["Trang chủ", "Cộng đồng", "Bấm giờ", "Kết quả", "Thêm"]) {
      await expect(tabs.getByText(name, { exact: true })).toBeVisible();
    }
    await expect(page.getByRole("button", { name: "Luyện tập" })).toBeHidden();

    await tabs.getByRole("button", { name: "Thêm" }).tap();
    const sheet = page.getByRole("dialog", { name: "Các mục khác" });
    await expect(sheet).toBeVisible();
    await expect(sheet.getByRole("link", { name: "Lịch giải" })).toBeVisible();
    await sheet.getByRole("link", { name: "Lịch giải" }).tap();
    await expect(page).toHaveURL(/\/wca/);
    await expect(sheet).toBeHidden();
  });

  test("không có thanh trên; thẻ tài khoản ở đầu sheet Thêm, đổi giao diện không đóng sheet", async ({ page }) => {
    await page.goto("/learn/solve");
    await expect(page.getByRole("button", { name: "Tài khoản và tùy chọn" })).toBeHidden();
    await page.getByRole("navigation", { name: "Điều hướng chính" }).getByRole("button", { name: "Thêm" }).tap();
    const sheet = page.getByRole("dialog", { name: "Các mục khác" });
    await expect(sheet).toBeVisible();
    const accountCard = sheet.getByRole("region", { name: "Tài khoản và tùy chọn", exact: true });
    await expect(accountCard.getByRole("button", { name: "Đăng nhập" })).toBeVisible();
    await expect(accountCard.getByRole("link", { name: "Cài đặt", exact: true })).toBeVisible();
    const catalogue = sheet.getByRole("region", { name: "Cài đặt và hồ sơ", exact: true });
    await expect(catalogue.getByRole("link", { name: "Cài đặt", exact: true })).toBeVisible();
    await sheet.getByRole("group", { name: "Giao diện" }).getByRole("button", { name: "Tối" }).tap();
    await expect(sheet).toBeVisible();
  });

  for (const route of ["/", "/history", "/settings", "/guide"]) {
    test(`mọi điều khiển trên ${route} đủ lớn để chạm (44px)`, async ({ page }) => {
      await page.goto(route);
      await page.waitForLoadState("networkidle");
      expect(await undersizedTargets(page)).toEqual([]);
    });
  }
});

test.describe("tablet cảm ứng", () => {
  test.use({ viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true });

  test("mặc định navbar nằm trên, không có thanh tab dưới", async ({ page }) => {
    await page.goto("/learn/solve");
    const bar = page.getByRole("navigation", { name: "Điều hướng chính" });
    await expect(bar).toBeVisible();
    const box = await bar.boundingBox();
    expect(box!.y).toBeLessThan(80);
    await expect(bar.getByRole("button", { name: "Luyện tập" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Thêm" })).toHaveCount(0);
  });

  test("đổi vị trí navbar trong Cài đặt, Giao diện", async ({ page }) => {
    await page.goto("/settings");
    // Màn hẹp hơn 1024px: mỗi nhóm Cài đặt là một dòng, chạm để mở.
    await page.getByRole("button", { name: "Giao diện", exact: true }).tap();
    const choices = page.getByRole("group", { name: "Vị trí thanh điều hướng" });
    await expect(choices).toBeVisible();
    await choices.getByRole("button", { name: "Trái" }).tap();
    const bar = page.getByRole("navigation", { name: "Điều hướng chính" });
    await expect(bar.getByRole("link", { name: "Trang chủ" })).toBeVisible();
    const box = await bar.boundingBox();
    expect(box!.x).toBeLessThan(60);
    expect(box!.height).toBeGreaterThan(300);
    expect(await page.evaluate(() => localStorage.getItem("cfop-tablet-nav-position"))).toBe("left");
  });
});

test.describe("máy tính", () => {
  test.use({ viewport: { width: 1366, height: 768 } });

  test("không có tùy chọn vị trí navbar", async ({ page }) => {
    await page.goto("/settings");
    await page.getByRole("tab", { name: "Giao diện" }).click();
    await expect(page.getByRole("tabpanel", { name: "Giao diện" })).toBeVisible();
    await expect(page.getByRole("group", { name: "Vị trí thanh điều hướng" })).toHaveCount(0);
  });
});
