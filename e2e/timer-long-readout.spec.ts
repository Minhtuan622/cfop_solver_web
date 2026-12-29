import { expect, test, type Page } from "@playwright/test";

/** Đồng hồ quá một phút và lúc đang chạy (F01, T01, T03 trong đợt sửa UX bấm giờ). */

async function openTimer(page: Page, storage: Record<string, string> = {}) {
  await page.clock.install();
  await page.addInitScript(values => {
    localStorage.setItem("cfop-timer-event", "333");
    localStorage.setItem("cfop-timer-inspection", "off");
    localStorage.setItem("cfop-timer-hold-ms", "0");
    for (const [key, value] of Object.entries(values)) localStorage.setItem(key, value);
  }, storage);
  await page.goto("/timer");
  await expect(page.locator(".cfop-digits-text")).toBeVisible();
}

/** Mép trái, phải, trên, dưới của số so với khung nhìn. */
const digitsBox = (page: Page) =>
  page.locator(".cfop-digits-text").evaluate(node => {
    const box = node.getBoundingClientRect();
    return { left: box.left, right: box.right, top: box.top, bottom: box.bottom, width: innerWidth, height: innerHeight };
  });

const solveCount = (page: Page) =>
  page.evaluate(() => (JSON.parse(localStorage.getItem("cfop-solve-history-v1") ?? "[]") as unknown[]).length);

for (const style of ["paper", "stackmat"]) {
  for (const [width, height] of [[320, 568], [390, 844], [568, 320], [1440, 900]] as const) {
    test(`số quá một phút không bị cắt: ${style} ${width}×${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await openTimer(page, { "cfop-ui-style": style });
      await page.keyboard.press("Space");
      await page.clock.fastForward(62_000);
      await page.clock.runFor(100);
      await expect(page.locator(".cfop-digits-text")).toContainText("01:02");
      const running = await digitsBox(page);
      console.log(`T01 ${style} ${width}x${height} left=${running.left.toFixed(1)} right=${running.right.toFixed(1)}`);
      expect(running.left).toBeGreaterThanOrEqual(-1);
      expect(running.right).toBeLessThanOrEqual(running.width + 1);
      await page.keyboard.press("Space");
      await page.clock.runFor(500);
      const stopped = await digitsBox(page);
      expect(stopped.left).toBeGreaterThanOrEqual(-1);
      expect(stopped.right).toBeLessThanOrEqual(stopped.width + 1);
      expect(await solveCount(page)).toBe(1);
    });
  }
}

test("đang giải thì Tab không đi vào lệnh bị che, Space dừng đúng một lượt", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTimer(page);
  await page.keyboard.press("Space");
  for (let index = 0; index < 7; index += 1) {
    await page.keyboard.press("Tab");
    const outside = await page.evaluate(() => {
      const focused = document.activeElement;
      if (!focused || focused === document.body) return false;
      return !document.querySelector(".cfop-digits")!.closest("section")!.contains(focused);
    });
    expect(outside).toBe(false);
  }
  await page.keyboard.press("Space");
  await page.clock.runFor(500);
  expect(await solveCount(page)).toBe(1);
  await expect(page.getByRole("menuitem")).toHaveCount(0);
  await expect(page.locator("[inert]")).toHaveCount(0);
});

test("điện thoại thấp: đề dài không đẩy đồng hồ ra khỏi màn", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 568, height: 320 }, hasTouch: true, isMobile: true, locale: "vi-VN" });
  const page = await context.newPage();
  await openTimer(page, { "cfop-timer-event": "777", "cfop-scramble-size": "lg" });
  await page.waitForTimeout(500);
  const box = await digitsBox(page);
  console.log(`T03 568x320 777 top=${box.top.toFixed(1)} bottom=${box.bottom.toFixed(1)}`);
  expect(box.top).toBeGreaterThanOrEqual(0);
  expect(box.bottom).toBeLessThanOrEqual(box.height - 56);
  await page.getByRole("button", { name: "Xem đủ đề" }).click();
  await expect(page.getByRole("dialog", { name: "Đề đang giải" })).toBeVisible();
  await context.close();
});
