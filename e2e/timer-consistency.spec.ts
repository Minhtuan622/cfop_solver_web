import { expect, test } from "@playwright/test";

const viewports = [
  { name: "desktop", viewport: { width: 1440, height: 900 }, hasTouch: false },
  { name: "tablet", viewport: { width: 768, height: 1024 }, hasTouch: true },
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
    const weekRow = dialog.getByRole("rowheader", { name: "Tuần", exact: true }).locator("..");
    await expect(weekRow.getByText("Hợp lệ 87 / 0 · DNF 13 / 0", { exact: true })).toBeVisible();
    await expect(weekRow.getByText("Trung vị 18.00s / —", { exact: true })).toBeVisible();
    await expect(weekRow.getByText("IQR 8.00s / —", { exact: true })).toBeVisible();
    expect(await dialog.evaluate(node => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(2);
    expect(await page.evaluate(() => localStorage.getItem("cfop-solve-history-v1"))).toBe(historyBefore);
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
  });
});

test("mốc cuối nước video giữ PB nhưng không thay thế đánh giá hiệu quả lời giải", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    // Saved center-fixed notation from the Video session U', M, M', R'.
    const video = {
      id: "video", createdAt: Date.now(), eventId: "333", input: "R U",
      inputKind: "scramble", inspectionMs: 0, elapsedMs: 1800, penalty: "none",
      moves: 6, solution: "U' R L' R' L R'", moveTimes: [100, 400, 400, 600, 600, 800],
      note: "", tags: [], source: "video",
      phaseSplits: [{ phase: "Cross", elapsedMs: 100, markedAtMs: 100 }, { phase: "F2L", elapsedMs: 0, markedAtMs: 100 },
        { phase: "OLL", elapsedMs: 0, markedAtMs: 100 }, { phase: "PLL", elapsedMs: 700, markedAtMs: 800 }],
    };
    localStorage.setItem("cfop-language", "vi");
    localStorage.setItem("cfop-solve-history-v1", JSON.stringify([
      video, { ...video, id: "other", source: "smartcube", createdAt: video.createdAt - 1000, elapsedMs: 2500 },
    ]));
    localStorage.setItem("cfop-timer-event", "333");
    localStorage.setItem("cfop-timer-session-333", "default");
    localStorage.setItem("cfop-layout-v1", JSON.stringify({ timer: { preset: "focus" } }));
  });
  await page.goto("/timer");
  const raw = await page.evaluate(() => localStorage.getItem("cfop-solve-history-v1"));
  await page.getByRole("button", { name: "Tùy chọn", exact: true }).click();
  await page.getByRole("button", { name: "Phân tích", exact: true }).click();
  const analytics = page.getByRole("dialog", { name: "Phân tích" });
  const efficiency = analytics.getByRole("heading", { name: "HIỆU QUẢ LỜI GIẢI" }).locator("xpath=ancestor::section[1]");
  await expect(efficiency.getByText("2.40", { exact: true })).toBeVisible();
  await expect(efficiency.getByText("STEADY")).toBeVisible();
  await expect(efficiency.getByText(/Không dùng lượt dựng từ video/)).toBeVisible();
  await expect(efficiency.getByText("3.33", { exact: true })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(analytics).toHaveCount(0);
  await page.getByRole("button", { name: /Tốt nhất/ }).click();
  const pb = page.getByRole("dialog", { name: "Chi tiết thành tích · PB" });
  await expect(pb.getByText(/6 nước quy đổi/)).toBeVisible();
  await expect(pb.getByText("Thời gian ước tính theo mốc cuối giai đoạn")).toBeVisible();
  await expect(pb.getByText(/PLL 0\.70s/)).toBeVisible();
  await expect(pb.getByText(/3\.33 TPS/)).toHaveCount(0);
  await expect(pb.getByRole("button", { name: "Phát lời giải" })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("cfop-solve-history-v1"))).toBe(raw);
});
