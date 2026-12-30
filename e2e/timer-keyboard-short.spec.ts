import { expect, test, type Page } from "@playwright/test";

// Các lỗi tìm được khi kiểm đủ tiêu chí F01, T01, T03, T04, T05, F12.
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

test("GAN Timer kết nối được và ghi đúng một lượt từ đồng hồ", async ({ page }) => {
  await page.addInitScript(() => {
    const device = Object.assign(new EventTarget(), { id: "e2e", name: "GAN-E2E" }) as EventTarget & { gatt?: unknown };
    const state = { ms: 0, last: [0, 0, 0] };
    (window as unknown as { gan: typeof state }).gan = state;
    const bytes = (ms: number) => [Math.floor(ms / 60000), Math.floor((ms % 60000) / 1000), (ms % 1000) & 255, (ms % 1000) >> 8];
    const characteristic = { readValue: () => new Promise(resolve => setTimeout(() => resolve({ buffer: new Uint8Array([...bytes(state.ms), ...state.last.flatMap(bytes)]).buffer }), 30)) };
    const server = { device, connect: async () => server, disconnect() {}, getPrimaryService: async () => ({ getCharacteristic: async () => characteristic }) };
    device.gatt = server;
    Object.defineProperty(navigator, "bluetooth", { configurable: true, value: { getAvailability: async () => true, requestDevice: async () => device } });
  });
  await seed(page, {});
  await page.goto("/timer");
  await expect(page.locator(".cfop-digits-text")).toBeVisible({ timeout: 60_000 });
  await page.getByRole("button", { name: "Tùy chọn", exact: true }).click();
  await page.getByRole("button", { name: "Kết nối GAN Timer" }).click();
  await expect(page.getByRole("dialog").getByText(/GAN Timer · đã kết nối/)).toBeVisible();
  await page.keyboard.press("Escape");
  const set = (ms: number, last?: number[]) => page.evaluate(([value, times]) => Object.assign((window as unknown as { gan: object }).gan, { ms: value }, times ? { last: times } : {}), [ms, last] as const);
  await set(1500); await page.waitForTimeout(200);
  await set(9000); await page.waitForTimeout(200);
  await set(12_340, [12_340, 0, 0]);
  await expect.poll(() => solves(page)).toBe(1);
});

test("đổi từ điện thoại sang máy tính bảng khi đang chọn mục thanh điều hướng: bảng vẫn mở, Esc về nút mở", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await seed(page, {});
  await page.goto("/settings?group=appearance");
  await page.getByRole("button", { name: /Mục trên thanh điều hướng/ }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.waitForTimeout(400);
  await expect(page.getByRole("dialog")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Tùy chỉnh", exact: true })).toBeFocused();
});

test("máy tính bảng thấp, chữ 200%: thanh điều hướng cao quá thì thôi dính, không che đồng hồ", async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 541 });
  await seed(page, {});
  await page.goto("/timer");
  const digits = page.locator(".cfop-digits-text");
  await expect(digits).toBeVisible({ timeout: 60_000 });
  const bar = page.locator("header[data-app-nav=top]");
  await expect(bar).not.toHaveAttribute("data-bar-tall", /.*/);
  await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
  await expect(bar).toHaveAttribute("data-bar-tall", "");
  await expect.poll(() => digits.evaluate(node => {
    node.scrollIntoView({ block: "center", behavior: "instant" });
    const box = node.getBoundingClientRect();
    return Boolean(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)?.closest("header"));
  })).toBe(false);
});
