import { expect, test, type Page } from "@playwright/test";
import { f2lEntries } from "../client/src/features/coach/lib/coachF2LInsights.fixtures";

const dialog = (page: Page) => page.getByRole("dialog", { name: "Thiết lập luyện từ Coach" });
const countHistory = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("cfop-solve-history-v1") ?? "[]").length as number);

test("measured final F2L case: confirm, repeat two timed drills, then clear exact mode", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const fixtures = f2lEntries(Date.now());
  await page.addInitScript(entries => {
    if (localStorage.getItem("cfop-solve-history-v1")) return;
    localStorage.setItem("cfop-language", "vi");
    localStorage.setItem("cfop-solve-history-v1", JSON.stringify(entries));
    localStorage.setItem("cfop-timer-event", "222");
    localStorage.setItem("cfop-timer-inspection", "off");
    localStorage.setItem("cfop-timer-hold-ms", "0");
  }, fixtures);
  const openExact = async () => {
    await page.goto("/coach");
    const card = page.getByRole("region", { name: "Nhịp ghép cặp và case F2L cuối" });
    await card.getByRole("button", { name: "Bấm giờ riêng F2L-04-BL" }).click();
    await expect(dialog(page)).toBeVisible();
    await expect(dialog(page).getByText(/Luyện riêng case F2L-04-BL/)).toBeVisible();
  };
  await openExact();
  await dialog(page).getByRole("button", { name: "Giữ thiết lập hiện tại" }).click();
  await expect(dialog(page)).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("cfop-timer-event"))).toBe("222");
  expect(await countHistory(page)).toBe(fixtures.length);

  await openExact();
  await dialog(page).getByRole("button", { name: "Áp dụng thiết lập" }).click();
  await expect(page).toHaveURL(/\/timer$/);
  await expect(page.getByText(/Đang luyện riêng F2L-04-BL/)).toBeVisible();
  for (let i = 0; i < 2; i++) {
    await expect(page.getByTestId("practice-case")).toHaveText("F2L 04 · BL");
    await expect(page.locator(".cfop-digits-text")).toBeVisible();
    await page.keyboard.press("Space");
    await page.waitForTimeout(150);
    await page.keyboard.press("Space");
    await expect.poll(() => countHistory(page)).toBe(fixtures.length + i + 1);
  }
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("cfop-solve-history-v1") ?? "[]").slice(0, 2) as { eventId: string; sessionId?: string; tags: string[] }[]);
  expect(saved).toHaveLength(2);
  expect(saved.every(entry => entry.eventId === "333" && entry.sessionId?.startsWith("practice:") && entry.tags.length === 1 && entry.tags[0] === "F2L-04-BL")).toBe(true);

  // Explicitly choosing a different family ends the target lock; the next
  // scramble comes from the ordinary random family draw, not the old case.
  await page.getByRole("combobox", { name: "Chế độ luyện" }).click();
  await page.getByRole("option", { name: "Luyện OLL (57 trường hợp)", exact: true }).click();
  await expect(page.getByText(/Đang luyện riêng F2L-04-BL/)).toHaveCount(0);
  await expect(page.getByTestId("practice-case")).toHaveText(/^OLL /);
  expect(await countHistory(page)).toBe(fixtures.length + 2);
  await page.goto("/coach");
  const card = page.getByRole("region", { name: "Nhịp ghép cặp và case F2L cuối" });
  await expect(card.getByText("7 ngày: 2 lượt luyện hợp lệ / 2 lượt ghi đúng case")).toBeVisible();
});
