import { expect, test, type Page } from "@playwright/test";

// Các lỗi tìm được khi kiểm đủ tiêu chí F01, T01, T03, T04 (29/12/2026).
const seed = (page: Page, values: Record<string, string>) =>
  page.addInitScript(entries => {
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, value);
  }, { "cfop-language": "vi", "cfop-timer-event": "333", "cfop-timer-inspection": "off", "cfop-timer-hold-ms": "0", ...values });
const solves = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem("cfop-solve-history-v1") ?? "[]") as unknown[]).length);
const start = async (page: Page) => {
  await expect(page.locator(".cfop-digits-text")).toBeVisible({ timeout: 60_000 });
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press("Space");
  await expect(page.locator("body")).toHaveAttribute("data-timer-focus", /.*/);
};

test("đang giải: Shift+Tab không dừng đồng hồ, Shift một mình vẫn dừng và chỉ ghi một lượt", async ({ page }) => {
  await seed(page, {});
  await page.goto("/timer");
  await start(page);
  await page.keyboard.press("Shift+Tab");
  await page.waitForTimeout(300);
  await expect(page.locator("body")).toHaveAttribute("data-timer-focus", /.*/);
  expect(await solves(page)).toBe(0);
  await page.keyboard.press("Shift");
  await expect.poll(() => solves(page)).toBe(1);
});

test("bộ nhớ đầy: lượt vừa giải không mất, có nút thử lưu lại", async ({ page }) => {
  await seed(page, {});
  await page.goto("/timer");
  await start(page);
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    (window as unknown as { free: () => void }).free = () => { Storage.prototype.setItem = original; };
    Storage.prototype.setItem = function (key: string, value: string) {
      if (key === "cfop-solve-history-v1") throw new DOMException("full", "QuotaExceededError");
      original.call(this, key, value);
    };
  });
  await page.waitForTimeout(300);
  await page.keyboard.press("Space");
  const retry = page.getByRole("button", { name: "Thử lưu lại" });
  await expect(retry).toBeVisible();
  await page.evaluate(() => (window as unknown as { free: () => void }).free());
  await retry.click();
  await expect.poll(() => solves(page)).toBe(1);
});

test.describe("điện thoại nhỏ xoay ngang", () => {
  test.use({ viewport: { width: 568, height: 320 }, hasTouch: true, isMobile: true });

  test("đề 7x7 cỡ lớn: chỉ một vùng cuộn quanh đề, đồng hồ thấy trọn", async ({ page }) => {
    await seed(page, { "cfop-timer-event": "777", "cfop-scramble-size": "lg" });
    await page.goto("/timer");
    const text = page.locator("[data-timer-header] p").first();
    await expect(text).toContainText("R", { timeout: 60_000 });
    await expect.poll(() => text.evaluate(node => {
      let count = 0;
      for (let el: HTMLElement | null = node as HTMLElement; el && el !== document.body; el = el.parentElement)
        if (/(auto|scroll)/.test(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight + 1) count += 1;
      return count;
    })).toBeLessThanOrEqual(1);
    const digits = (await page.locator(".cfop-digits-text").boundingBox())!;
    const bar = (await page.locator("[data-bottom-tabbar]").first().boundingBox())!;
    expect(digits.y).toBeGreaterThanOrEqual(0);
    expect(digits.y + digits.height).toBeLessThanOrEqual(bar.y);
  });
});
