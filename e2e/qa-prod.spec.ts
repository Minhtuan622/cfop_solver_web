import { expect, test, type Page } from "@playwright/test";
import { mockTrpc, serverDown } from "./helpers/mockTrpc";

/** Chạy trên bản production: chunk hỏng sau deploy, ngoại tuyến, tham số khôi phục không lọt ra ngoài. */
const loads = async (page: Page) => page.evaluate(() => Number(sessionStorage.getItem("qa-loads")));
const countLoads = (page: Page) => page.addInitScript(() => sessionStorage.setItem("qa-loads", String(Number(sessionStorage.getItem("qa-loads") ?? 0) + 1)));
const go = (page: Page, path: string) => page.evaluate(next => window.history.pushState(null, "", next), path);

test.describe("không có service worker", () => {
  test.use({ serviceWorkers: "block" });

  test("chunk 404 sau khi web lên bản mới: tự tải lại đúng một lần rồi mở được trang", async ({ page }) => {
    await countLoads(page);
    await mockTrpc(page, () => undefined);
    let broken = true;
    await page.route(/\/assets\/Donate-[^/]+\.js/, route => (broken ? route.fulfill({ status: 404, body: "" }) : route.continue()));
    await page.goto("/about");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    page.once("framenavigated", () => { broken = false; });
    page.on("request", request => { if (request.isNavigationRequest()) broken = false; });
    await go(page, "/donate");
    await expect(page.getByRole("img", { name: /Mã QR/ })).toBeVisible({ timeout: 20_000 });
    expect(await loads(page)).toBe(2);
    await expect(page).toHaveURL(/\/donate$/);
  });

  test("chunk hỏng hẳn: tải lại một lần, không lặp; còn thanh điều hướng, nút Tải lại và Về trang chủ", async ({ page }) => {
    await countLoads(page);
    await mockTrpc(page, () => undefined);
    await page.route(/\/assets\/Donate-[^/]+\.js/, route => route.abort());
    await page.goto("/about");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await go(page, "/donate");
    await expect(page.getByRole("heading", { name: "Chưa tải được trang này" })).toBeVisible({ timeout: 20_000 });
    await page.waitForTimeout(3_000);
    expect(await loads(page)).toBe(2);
    await expect(page.getByRole("navigation").first()).toBeVisible();
    await expect(page.getByRole("button", { name: "Tải lại trang" })).toBeVisible();
    await page.getByRole("link", { name: "Về trang chủ" }).click();
    await expect(page).toHaveURL(url => url.pathname === "/");
    await expect(page.getByRole("heading", { name: "Chưa tải được trang này" })).toHaveCount(0);
  });

  test("đang bấm giờ mà chunk hỏng: không tải lại, lượt đang đo còn nguyên", async ({ page }) => {
    await countLoads(page);
    await page.addInitScript(() => { localStorage.setItem("cfop-timer-inspection", "off"); localStorage.setItem("cfop-language", "vi"); });
    await mockTrpc(page, () => undefined);
    await page.goto("/timer");
    await expect(page.locator(".cfop-digits-text").first()).toBeVisible();
    await page.keyboard.down("Space");
    await page.waitForTimeout(700);
    await page.keyboard.up("Space");
    if ((await page.locator("body").getAttribute("data-timer-focus")) !== "true") {
      await page.keyboard.down("Space");
      await page.waitForTimeout(700);
      await page.keyboard.up("Space");
    }
    await expect(page.locator("body")).toHaveAttribute("data-timer-focus", "true");
    await page.evaluate(() => window.dispatchEvent(new Event("vite:preloadError", { cancelable: true })));
    await page.waitForTimeout(1_500);
    expect(await loads(page)).toBe(1);
    await expect(page.locator("body")).toHaveAttribute("data-timer-focus", "true");
  });

  test("mã đặt lại mật khẩu không vào tiêu đề, đo lường hay yêu cầu nào khác", async ({ page }) => {
    const token = "ma-gia-khong-that-1234567890";
    const leaks: string[] = [];
    page.on("request", request => {
      const url = request.url();
      const body = request.postDataBuffer()?.toString("latin1") ?? "";
      const referrer = request.headers().referer ?? "";
      if ((url.includes(token) && !request.isNavigationRequest()) || body.includes(token) || (referrer.includes(token) && new URL(url).origin !== new URL(page.url()).origin)) leaks.push(url);
    });
    await mockTrpc(page, () => undefined);
    await page.goto(`/profile?reset=${token}`);
    await expect(page.getByLabel("Mật khẩu mới")).toBeVisible();
    expect(await page.title()).not.toContain(token);
    await page.evaluate(() => { setTimeout(() => { throw new Error("lỗi giả"); }, 0); });
    await page.waitForTimeout(1_500);
    await page.goto("/about");
    await page.waitForTimeout(1_000);
    expect(leaks).toEqual([]);
  });

  test("một trang vẽ hỏng: báo lỗi khác với lỗi tải, thanh điều hướng còn, trang khác vẫn mở", async ({ page }) => {
    await mockTrpc(page, name => (name === "feed.explore" ? { posts: [{ id: 1 }], nextCursor: null } : undefined));
    await page.goto("/community/explore");
    await expect(page.getByRole("heading", { name: "Đã xảy ra lỗi không mong muốn." })).toBeVisible();
    await expect(page.getByRole("navigation").first()).toBeVisible();
    await go(page, "/about");
    await expect(page.getByRole("heading", { level: 1, name: /Rubik/ })).toBeVisible();
  });
});

test("ngoại tuyến sau khi cài: trang đọc và cài đặt mở được; mục cần mạng báo ngắn, có mạng lại thì thử tiếp được", async ({ page, context, browserName }) => {
  test.skip(browserName !== "chromium", "Playwright chỉ kiểm được service worker khi ngoại tuyến trên Chromium");
  test.setTimeout(180_000);
  await page.goto("/");
  await expect.poll(() => page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.active?.state ?? ""), { timeout: 60_000 }).toBe("activated");
  await page.reload();
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
  await context.setOffline(true);
  for (const [path, name] of [["/timer", null], ["/settings", "Cài đặt"], ["/guide", null], ["/licenses", null], ["/duong-la", "Không tìm thấy trang"], ["/donate", null]] as const) {
    await page.goto(path);
    await expect(page.getByRole("main")).not.toBeEmpty();
    if (name) await expect(page.getByRole("heading", { name }).first(), path).toBeVisible();
    await expect(page.getByText(/Đang mất mạng nên chưa mở/), path).toHaveCount(0);
  }
  await page.goto("/profile");
  await expect(page.getByRole("main").getByRole("button", { name: "Thử lại" })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("main").getByRole("button", { name: "Đăng nhập", exact: true })).toHaveCount(0);
  await page.goto("/community/explore");
  await expect(page.getByRole("main").getByRole("button", { name: "Thử lại" }).first()).toBeVisible({ timeout: 40_000 });
  await context.setOffline(false);
  await page.reload();
  await expect(page.getByRole("main")).not.toBeEmpty();
});
