import { expect, test, type Locator, type Page } from "@playwright/test";

/** Ca tái hiện cho đợt sửa tài khoản, trợ giúp, văn bản dài và lối phục hồi (A01–A09). Mọi phản hồi máy chủ đều giả. */

const account = {
  id: 802, email: "account@example.test", displayName: "Tài khoản thử", bio: "", avatarUrl: "", goalMs: null, wcaId: null,
  createdAt: "2026-08-27T00:00:00.000Z", lastSignedIn: "2026-08-27T00:00:00.000Z",
};

async function mockServer(page: Page, signedIn: boolean) {
  await page.route("**/api/trpc/**", async route => {
    const names = decodeURIComponent(new URL(route.request().url()).pathname.replace("/api/trpc/", "")).split(",");
    const result = (name: string): unknown => {
      if (name === "cfopAccount.me") return signedIn ? account : null;
      if (name === "feed.account") return { posts: [], nextCursor: null };
      if (name === "cfopAccount.wca.oauthStatus") return { configured: false };
      if (name === "cfopAccount.cloudState.save") return { revision: 1, updatedAt: "2026-08-27T00:00:00.000Z" };
      if (name === "feedback.bugReportStatus") return { email: true };
      if (name === "chat.unreadCount" || name === "notifications.unreadCount") return 0;
      if (["awards.forAccount", "podium.badges", "chat.conversations", "alerts.feed", "notifications.list"].includes(name)) return [];
      return null;
    };
    await route.fulfill({ contentType: "application/json", body: JSON.stringify(names.map(name => ({ result: { data: { json: result(name) } } }))) });
  });
  await page.route("**/api/chat/events", route => route.fulfill({ status: 204 }));
}

/** Giữa phần tử có thật sự nhận được ngón tay không, tính ở chỗ đang đứng (không tự cuộn hộ). */
const receivesPointer = (target: Locator) =>
  target.evaluate(element => {
    const box = element.getBoundingClientRect();
    const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    return Boolean(hit && element.contains(hit));
  });

const go = (page: Page, path: string) => page.evaluate(next => window.history.pushState(null, "", next), path);

for (const size of [{ width: 390, height: 844 }, { width: 568, height: 320 }]) {
  test.describe(`404 ở ${size.width}×${size.height}`, () => {
    test.use({ viewport: size, hasTouch: true, isMobile: true });
    test("nói rõ sự cố và về được trang chủ mà không phải cuộn", async ({ page }) => {
      await page.goto("/duong-dan-khong-co");
      await expect(page.getByRole("heading", { level: 1, name: "Không tìm thấy trang" })).toBeVisible();
      const home = page.getByRole("main").getByRole("link", { name: "Về trang chủ" });
      await expect.poll(() => receivesPointer(home)).toBe(true);
      await home.click();
      await expect(page).toHaveURL(url => url.pathname === "/");
    });
  });
}

test("năm đường dẫn cũ và link chia sẻ cũ vẫn tới đúng chỗ", async ({ page }) => {
  for (const [from, path, query] of [
    ["/study?lane=bld", "/learn/review", "lane=bld"],
    ["/support", "/donate", ""],
    ["/about-us", "/about", ""],
    ["/challenge", "/rooms", ""],
    ["/records", "/wca", "tab=rankings"],
    ["/?k=scramble&s=R%20U", "/learn/solve", ""],
  ]) {
    await page.goto(from);
    await expect(page).toHaveURL(url => url.pathname === path && url.search.includes(query));
  }
});

test("một trang không tải được thì thanh điều hướng còn nguyên và trang khác vẫn mở", async ({ page }) => {
  await page.goto("/about");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.route(/\/pages\/Donate/, route => route.abort());
  await go(page, "/donate");
  await expect(page.getByRole("heading", { name: "Chưa tải được trang này" })).toBeVisible();
  await expect(page.getByRole("navigation").first()).toBeVisible();
  await go(page, "/about");
  await expect(page.getByRole("heading", { level: 1, name: /Rubik/ })).toBeVisible();
});

test.describe("văn bản dài trên máy hẹp", () => {
  test.use({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true });

  test("chọn được chữ ở trang đọc, còn nút và đồng hồ thì không", async ({ page }) => {
    await mockServer(page, false);
    const selectable = (target: Locator) => target.evaluate(element => {
      // Chrome tính sẵn giá trị thừa kế; Safari và Firefox trả "auto", nghĩa là theo phần tử cha.
      for (let at: Element | null = element; at; at = at.parentElement) {
        const style = getComputedStyle(at);
        const value = style.userSelect || style.getPropertyValue("-webkit-user-select");
        if (value !== "auto") return value;
      }
      return "auto";
    });
    for (const path of ["/privacy", "/terms", "/licenses", "/about", "/guide/practice", "/data-deletion", "/contact", "/report-bug"]) {
      await page.goto(path);
      const paragraph = page.getByRole("main").locator("p:visible").last();
      await expect(paragraph).toBeVisible();
      expect(await selectable(paragraph), path).not.toBe("none");
    }
    expect(await selectable(page.getByRole("main").getByRole("button").first())).toBe("none");
    await page.goto("/timer");
    await expect(page.locator(".cfop-digits-text").first()).toBeVisible();
    expect(await selectable(page.locator(".cfop-digits-text").first())).toBe("none");
  });

  test("mã xóa dữ liệu 40 ký tự nằm gọn trong cột", async ({ page }) => {
    const code = "Ab3".repeat(14).slice(0, 40);
    await page.goto(`/data-deletion?code=${code}`);
    const body = page.getByText(code);
    await expect(body).toBeVisible();
    expect(await body.evaluate(element => element.scrollWidth - element.clientWidth)).toBeLessThanOrEqual(1);
  });

  test("giấy phép: tên gói và giấy phép dài không tràn cột", async ({ page }) => {
    await page.goto("/licenses");
    const list = page.getByRole("list", { name: "Gói mã nguồn mở" });
    await expect(list).toBeVisible();
    const overflowing = await list.locator("li").evaluateAll(items => items.filter(item => item.scrollWidth > item.clientWidth + 1).map(item => item.textContent));
    expect(overflowing).toEqual([]);
  });

  test("đăng nhập WCA hỏng: lý do và cách đi tiếp hiện ngay khi vừa mở", async ({ page }) => {
    await mockServer(page, false);
    await page.goto("/profile?wca=loginUnverified");
    const alert = page.getByRole("alert").filter({ hasText: "Chưa đăng nhập được bằng WCA" });
    await expect(alert).toHaveCount(1);
    await expect.poll(() => receivesPointer(alert)).toBe(true);
    await expect.poll(() => receivesPointer(page.getByRole("button", { name: "Đăng nhập cách khác" }))).toBe(true);
  });
});

test.describe("hướng dẫn nối với công cụ", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("mở công cụ rồi quay lại vẫn ở đúng mục", async ({ page }) => {
    await page.goto("/guide/practice");
    await page.getByRole("link", { name: "Xem Kết quả" }).click();
    await expect(page).toHaveURL(/\/history$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/guide\/practice#guide-history$/);
    await expect(page.getByRole("heading", { level: 2, name: "Kết quả" })).toBeInViewport();
  });

  test("câu hỏi đang mở vẫn mở sau khi quay lại", async ({ page }) => {
    await page.goto("/guide/faq");
    const question = page.locator('[id="guide-faq.delete"]');
    await question.locator("summary").focus();
    await page.keyboard.press("Enter");
    await question.getByRole("link", { name: "Xem cách xóa dữ liệu" }).click();
    await expect(page).toHaveURL(/\/data-deletion$/);
    await page.goBack();
    await expect(question).toHaveAttribute("open", "");
  });
});

for (const size of [{ width: 1366, height: 768 }, { width: 1440, height: 900 }, { width: 1920, height: 1080 }]) {
  test.describe(`thẻ liên kết WCA ở ${size.width}×${size.height}`, () => {
    test.use({ viewport: size });
    test("chữ hướng dẫn đủ rộng để đọc", async ({ page }) => {
      await mockServer(page, true);
      await page.goto("/profile");
      const hint = page.getByText(/^Đăng nhập WCA để xác minh ID/);
      await expect(hint).toBeVisible();
      expect((await hint.boundingBox())!.width).toBeGreaterThan(190);
      const button = page.getByRole("button", { name: "Liên kết bằng WCA" });
      const card = await button.evaluate(element => {
        const box = element.getBoundingClientRect();
        const frame = element.closest(".rounded-panel")!.getBoundingClientRect();
        return { left: box.left - frame.left, right: frame.right - box.right };
      });
      expect(card.left).toBeGreaterThanOrEqual(0);
      expect(card.right).toBeGreaterThanOrEqual(0);
    });
  });
}
