import { expect, test } from "@playwright/test";

const viewports = [
  { name: "desktop", viewport: { width: 1440, height: 900 }, hasTouch: false },
  { name: "tablet", viewport: { width: 820, height: 1180 }, hasTouch: true },
  { name: "phone", viewport: { width: 390, height: 844 }, hasTouch: true },
  { name: "narrow phone", viewport: { width: 320, height: 640 }, hasTouch: true },
] as const;

for (const device of viewports) test.describe(device.name, () => {
  test.use({ viewport: device.viewport, hasTouch: device.hasTouch, timezoneId: "UTC" });
  test("phân tích độ ổn định không trộn nội dung và phiên khác", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-07-01T12:00:00Z"));
    await page.addInitScript(() => {
      const now = Date.now();
      const common = { eventId: "333", input: "R U", inputKind: "scramble", inspectionMs: 0, moves: 0, solution: "", note: "", tags: [], phaseSplits: [], source: "manual" };
      const history = [
        ...Array.from({ length: 100 }, (_, i) => ({
          ...common, id: `regular-${i}`, createdAt: now - (i + 10) * 1_000,
          elapsedMs: i < 8 ? 0 : i < 28 ? 10000 : i < 38 ? 8000 : i < 50 ? 14000 : i < 55 ? 0 : 18000,
          penalty: i < 8 || (i >= 50 && i < 55) ? "DNF" : i >= 28 && i < 38 ? "+2" : "none",
        })),
        ...Array.from({ length: 25 }, (_, i) => ({ ...common, id: `other-event-${i}`, eventId: "222", createdAt: now - i * 10, elapsedMs: 1000, penalty: "none" })),
        ...Array.from({ length: 25 }, (_, i) => ({ ...common, id: `other-session-${i}`, sessionId: "other", createdAt: now - i * 10, elapsedMs: 1000, penalty: "none" })),
        ...Array.from({ length: 25 }, (_, i) => ({ ...common, id: `practice-${i}`, sessionId: "practice:oll", createdAt: now - i * 10, elapsedMs: 1000, penalty: "none" })),
      ];
      localStorage.setItem("cfop-language", "vi");
      localStorage.setItem("cfop-solve-history-v1", JSON.stringify(history));
      localStorage.setItem("cfop-solve-sessions-v1", JSON.stringify([
        { id: "other", name: "Phiên khác", eventId: "333", kind: "normal", createdAt: now - 100_000 },
        { id: "practice:oll", name: "Luyện OLL", eventId: "333", kind: "practice", createdAt: now - 100_000 },
      ]));
      localStorage.setItem("cfop-timer-event", "333");
      localStorage.setItem("cfop-timer-session-333", "default");
      localStorage.setItem("cfop-layout-v1", JSON.stringify({ timer: { preset: "focus" } }));
    });

    await page.goto("/timer");
    const historyBefore = await page.evaluate(() => localStorage.getItem("cfop-solve-history-v1"));
    await page.getByRole("button", { name: "Tùy chọn", exact: true }).click();
    await page.getByRole("button", { name: "Phân tích", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Phân tích" });
    const card = dialog.getByRole("region", { name: "Độ ổn định thời gian" });
    await expect(card.getByText("42/50 lượt có thời gian hợp lệ")).toBeVisible();
    await expect(card.getByText("45/50 lượt có thời gian hợp lệ")).toBeVisible();
    await expect(card.getByText("8/50 lượt · 16%")).toBeVisible();
    await expect(card.getByText("5/50 lượt · 10%")).toBeVisible();
    await expect(card.getByText("4s", { exact: true })).toBeVisible();
    await expect(card.getByText("10s", { exact: true })).toBeVisible();
    await expect(card.getByText("18s", { exact: true })).toBeVisible();
    const heatmap = dialog.getByRole("region", { name: "Bản đồ nhiệt luyện tập" });
    const disclosure = heatmap.locator("details");
    const summary = disclosure.locator("summary");
    await expect(summary).toHaveAccessibleName("Số lượt theo ngày (1 ngày hoạt động)");
    expect((await summary.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await expect(disclosure).not.toHaveAttribute("open", "");
    if (device.hasTouch) await summary.tap();
    else {
      await summary.focus();
      await page.keyboard.press("Enter");
    }
    await expect(disclosure).toHaveAttribute("open", "");
    await expect(disclosure.getByRole("listitem")).toHaveCount(1);
    await expect(disclosure.getByRole("listitem")).toHaveText(/: 100 lượt$/);
    await expect(disclosure.getByText(/Ngày không liệt kê có 0 lượt/)).toBeVisible();
    if (device.hasTouch) await summary.tap();
    else await page.keyboard.press("Enter");
    await expect(disclosure).not.toHaveAttribute("open", "");

    expect(await dialog.evaluate(node => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(2);
    expect(await page.evaluate(() => localStorage.getItem("cfop-solve-history-v1"))).toBe(historyBefore);
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
  });
});
