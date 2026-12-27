import { expect, test } from "@playwright/test";

const viewports = [
  { name: "desktop", viewport: { width: 1440, height: 900 }, hasTouch: false, opener: "Tìm tính năng", dialog: "Tìm tính năng" },
  { name: "tablet", viewport: { width: 768, height: 1024 }, hasTouch: true, opener: "Tìm tính năng", dialog: "Tìm tính năng" },
  { name: "narrow phone", viewport: { width: 320, height: 640 }, hasTouch: true, opener: "Thêm", dialog: "Các mục khác" },
] as const;

for (const device of viewports) test.describe(device.name, () => {
  test.use({ viewport: device.viewport, hasTouch: device.hasTouch, timezoneId: "UTC" });
  test("mục tiêu tuần có kiểm tra mẫu theo thời gian, đổi phiên không suy diễn", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-12-23T12:00:00Z"));
    await page.addInitScript(() => {
      const now = Date.now();
      const monday = new Date(now);
      monday.setHours(0, 0, 0, 0);
      monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
      const good = [true, true, true, false, true, true, true, false, true, true, true, false];
      // Synthetic fixture only: 44 completed qualifying weeks with a
      // predeclared changing historical pattern, never production history.
      const historyPattern = [...Array(12).fill(false), true, true, true, true, true, true, true, false, ...good, ...good] as boolean[];
      const common = { eventId: "333", source: "manual", penalty: "none", inputKind: "scramble", input: "R U",
        inspectionMs: 0, moves: 0, solution: "", note: "", tags: [], phaseSplits: [] };
      const records = historyPattern.flatMap((hit, index) => {
        const start = new Date(monday);
        start.setDate(start.getDate() - 7 * (historyPattern.length - index));
        return Array.from({ length: 10 }, (_, i) => ({
          ...common, id: `weekly-${index}-${i}`, createdAt: start.getTime() + i * 1000,
          elapsedMs: hit ? 9000 : 30000,
        }));
      });
      const last = new Date(monday);
      last.setDate(last.getDate() - 7);
      const extra = [
        ...Array.from({ length: 10 }, (_, i) => ({ ...common, id: `sparse-${i}`, sessionId: "sparse", createdAt: last.getTime() + i * 1000, elapsedMs: 9000 })),
        // Incomplete week and practice drills cannot count as a completed
        // qualifying normal week.
        ...Array.from({ length: 10 }, (_, i) => ({ ...common, id: `partial-${i}`, createdAt: now - i * 1000, elapsedMs: 9000 })),
        ...Array.from({ length: 10 }, (_, i) => ({ ...common, id: `drill-${i}`, sessionId: "practice:oll", createdAt: last.getTime() + i * 1000, elapsedMs: 1000 })),
      ];
      localStorage.setItem("cfop-language", "vi");
      localStorage.setItem("cfop-solve-history-v1", JSON.stringify([...records, ...extra]));
      localStorage.setItem("cfop-solve-sessions-v1", JSON.stringify([{ id: "sparse", name: "Phiên ít dữ liệu", eventId: "333", kind: "normal", createdAt: last.getTime() }]));
    });
    await page.goto("/coach");
    const before = await page.evaluate(() => localStorage.getItem("cfop-solve-history-v1"));
    await page.getByRole("button", { name: device.opener, exact: true }).click();
    const catalogue = page.getByRole("dialog", { name: device.dialog }).locator("[data-feature-finder]");
    await catalogue.getByRole("searchbox").fill("du bao tuan");
    await expect(catalogue.getByRole("link")).toHaveCount(1);
    await catalogue.getByRole("link", { name: "Ước tính Ao5 kế tiếp" }).click();
    await expect(page).toHaveURL(/\/history\?view=ao5$/);
    const report = page.getByRole("region", { name: "Xu hướng đạt mốc Ao5 theo tuần" });
    await expect(report.getByText(/Tuần đủ mẫu: 44\/52/)).toBeVisible();
    await expect(report.getByText("70%", { exact: true })).toHaveCount(3);
    await expect(report.getByText("Khối kiểm tra theo thời gian 2")).toHaveCount(3);
    await expect(report.getByText(/không bảo đảm đã hiệu chuẩn/)).toBeVisible();
    await page.getByRole("combobox", { name: "Phiên 3×3 thường" }).click();
    await page.getByRole("option", { name: "Phiên ít dữ liệu" }).click();
    await expect(report.getByText(/Tuần đủ mẫu: 1\/52/)).toBeVisible();
    await expect(report.getByText(/Chưa dự báo: cần 44 tuần đủ mẫu \(thêm 43\)/)).toHaveCount(3);
    await expect(report.getByText("70%", { exact: true })).toHaveCount(0);
    expect(await report.evaluate(node => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(2);
    expect(await page.evaluate(() => localStorage.getItem("cfop-solve-history-v1"))).toBe(before);
  });
});
