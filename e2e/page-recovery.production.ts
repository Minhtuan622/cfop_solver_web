import { expect, test, type Page } from "@playwright/test";
import { mockTrpc } from "./helpers/mockTrpc";

/** A09 trên bản production: bản mới vừa lên, chunk tải hỏng, mất mạng. */

const go = (page: Page, path: string) => page.evaluate(next => window.history.pushState(null, "", next), path);
async function setup(page: Page) {
  await page.addInitScript(() => localStorage.setItem("cfop-language", "vi"));
  return mockTrpc(page, name => (name === "wca.countries" ? [{ iso2: "VN", name: "Vietnam", continentId: "_Asia" }] : undefined));
}

test.describe("bản mới vừa lên khi tab cũ còn mở", () => {
  test.use({ serviceWorkers: "block" });

  test("chunk cũ không còn: tự tải lại đúng một lần, tới đúng trang kèm tham số", async ({ page }) => {
    await setup(page);
    await page.goto("/about");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    let gone = true;
    await page.route(/\/assets\/Guide-[^/]+\.js/, route => (gone ? route.fulfill({ status: 404, body: "" }) : route.fallback()));
    let loads = 0;
    page.on("load", () => { loads += 1; gone = false; });
    page.once("framenavigated", () => undefined);
    page.on("request", request => { if (request.isNavigationRequest()) gone = false; });
    await go(page, "/guide/practice?tu=tab-cu#guide-history");
    await expect(page.locator("#guide-history")).toBeVisible();
    expect(loads).toBe(1);
    expect(new URL(page.url()).search + new URL(page.url()).hash).toBe("?tu=tab-cu#guide-history");
  });

  test("tải lại vẫn hỏng: dừng ở lời báo có lối về, không lặp tải lại", async ({ page }) => {
    await setup(page);
    await page.goto("/about");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.route(/\/assets\/Guide-[^/]+\.js/, route => route.fulfill({ status: 404, body: "" }));
    let loads = 0;
    page.on("load", () => { loads += 1; });
    await go(page, "/guide/practice");
    await expect(page.getByRole("heading", { level: 1, name: "Chưa tải được trang này" })).toBeVisible();
    await page.waitForTimeout(2500);
    expect(loads).toBe(1);
    await expect(page.getByRole("navigation").first()).toBeVisible();
    await page.getByRole("alert").getByRole("link", { name: "Về trang chủ" }).click();
    await expect(page).toHaveURL(url => url.pathname === "/");
  });

  test("đang bấm giờ thì không tự tải lại", async ({ page }) => {
    await setup(page);
    await page.goto("/timer");
    await expect(page.locator(".cfop-digits-text").first()).toBeVisible();
    await page.route(/\/assets\/Guide-[^/]+\.js/, route => route.fulfill({ status: 404, body: "" }));
    let loads = 0;
    page.on("load", () => { loads += 1; });
    await page.evaluate(() => { document.body.dataset.timerFocus = "true"; window.dispatchEvent(new Event("vite:preloadError", { cancelable: true })); });
    await page.waitForTimeout(1500);
    expect(loads).toBe(0);
    await expect(page.locator(".cfop-digits-text").first()).toBeVisible();
  });
});

test("PWA mất mạng: mở thẳng và tải lại được trang chưa từng vào; mục cần mạng nói rõ rồi tự tải tiếp khi có mạng", async ({ page, context }) => {
  test.setTimeout(180_000);
  await setup(page);
  await page.goto("/");
  await expect.poll(() => page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.active?.state ?? ""), { timeout: 60_000 }).toBe("activated");
  await page.reload();
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
  await context.unrouteAll();
  await page.unrouteAll();
  await context.setOffline(true);
  try {
    for (const [path, heading] of [["/guide/practice", /./], ["/settings?group=timer", "Cài đặt"], ["/privacy", /./], ["/licenses", /./], ["/data-deletion", /./], ["/khong-co-trang-nay", "Không tìm thấy trang"]] as const) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1, name: heading }).first(), path).toBeVisible();
      await expect(page.getByText("Đã xảy ra lỗi không mong muốn.")).toHaveCount(0);
      expect(new URL(page.url()).pathname + new URL(page.url()).search).toBe(path);
    }
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: "Không tìm thấy trang" })).toBeVisible();
    // Đang mở web thì rớt mạng, rồi mở thẳng: mọi mục cần mạng đều nói là mất mạng, không "Đang tải" mãi.
    for (const path of ["/wca", "/wca/persons/2016ABCD01", "/wca/live/HCM2026", "/wca/competitions/HCM2026", "/community/explore", "/community/p/1", "/community/messages", "/community/g/5", "/profile", "/admin"]) {
      await page.goto(path);
      await expect(page.getByRole("main").getByText(/mất mạng|Kiểm tra mạng/i).first(), path).toBeVisible();
      await expect(page.getByText("Đã xảy ra lỗi không mong muốn.")).toHaveCount(0);
    }
    await page.goto("/report-bug");
    await expect(page.getByText(/^Chưa hỏi được máy chủ/)).toBeVisible();
    await expect(page.getByText(/^Email đang tạm tắt/)).toHaveCount(0);
    await page.goto("/wca");
    await expect(page.getByRole("main").getByText(/mất mạng/i).first()).toBeVisible();
    await mockTrpc(page, name => (name === "wca.countries" ? [{ iso2: "VN", name: "Vietnam", continentId: "_Asia" }] : undefined));
    await context.setOffline(false);
    // Không bấm gì: có mạng lại là tự tải.
    await expect(page.getByText("Chưa có giải nào kết thúc gần đây.")).toBeVisible({ timeout: 30_000 });
  } finally {
    await context.setOffline(false);
  }
});
