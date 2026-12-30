import { expect, test, type Page } from "@playwright/test";

/** Lỗi thấy khi thử bằng iPad, Android giả lập và NVDA. Mọi phản hồi máy chủ đều giả. */

const account = {
  id: 802, email: "account@example.test", displayName: "Tài khoản thử", bio: "", avatarUrl: "", goalMs: null, wcaId: null,
  createdAt: "2026-08-27T00:00:00.000Z", lastSignedIn: "2026-08-27T00:00:00.000Z",
};

async function mockServer(page: Page, signedIn: boolean) {
  await page.route("**/api/trpc/**", async route => {
    const names = decodeURIComponent(new URL(route.request().url()).pathname.replace("/api/trpc/", "")).split(",");
    const result = (name: string): unknown => {
      if (name === "cfopAccount.me") return signedIn ? account : null;
      if (name.endsWith("unreadCount")) return 0;
      if (name === "cfopAccount.cloudState.save") return { revision: 1, updatedAt: "2026-08-27T00:00:00.000Z" };
      if (["chat.conversations", "alerts.feed", "notifications.list", "awards.forAccount", "podium.badges"].includes(name)) return [];
      return null;
    };
    await route.fulfill({ contentType: "application/json", body: JSON.stringify(names.map(name => ({ result: { data: { json: result(name) } } }))) });
  });
  await page.route("**/api/chat/events", route => route.fulfill({ status: 204 }));
}

test.describe("máy tính bảng dọc", () => {
  test.use({ hasTouch: true, isMobile: true });
  for (const width of [768, 820]) {
    test(`đăng nhập rồi thanh điều hướng vẫn một hàng ở ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 1180 });
      await mockServer(page, true);
      await page.goto("/timer");
      await expect(page.locator("header[data-app-nav]").getByRole("button", { name: "Tin nhắn" })).toBeVisible();
      const nav = page.getByRole("navigation", { name: "Điều hướng chính" });
      await page.evaluate(() => document.fonts.ready);
      const middles = await nav.locator(":scope a:visible, :scope [aria-haspopup]:visible").evaluateAll(items =>
        items.map(item => { const box = item.getBoundingClientRect(); return Math.round(box.y + box.height / 2); }));
      expect(middles.length).toBeGreaterThan(4);
      expect(Math.max(...middles) - Math.min(...middles)).toBeLessThan(8);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    });
  }
});

test("mất mạng thì trang giải thưởng báo ngoại tuyến, không kẹt ở Đang tải", async ({ page, context }) => {
  await mockServer(page, false);
  await page.goto("/awards");
  const tab = page.getByRole("button", { name: "WCA", exact: true });
  await expect(tab).toBeVisible();
  await context.setOffline(true);
  await tab.click();
  await expect(page.locator("#main-content").getByText("Đang mất mạng").first()).toBeVisible();
  await expect(page.locator("#main-content").getByText("Đang tải", { exact: true })).toHaveCount(0);
});

test("dải Cross tối ưu đọc được tên màu, không chỉ con số", async ({ page }) => {
  await page.goto("/timer");
  const colors = page.getByRole("list", { name: "Cross tối ưu" }).getByRole("listitem");
  await expect(colors).toHaveCount(6);
  await expect(colors.first()).toHaveText(/Cross .+: \d+ move/, { timeout: 60_000 });
});
