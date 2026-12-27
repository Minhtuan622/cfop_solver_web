import { expect, test } from "@playwright/test";

const viewports = [
  { name: "desktop", viewport: { width: 1440, height: 900 }, hasTouch: false, opener: "Tìm tính năng", dialog: "Tìm tính năng" },
  { name: "tablet", viewport: { width: 768, height: 1024 }, hasTouch: true, opener: "Tìm tính năng", dialog: "Tìm tính năng" },
  { name: "narrow phone", viewport: { width: 320, height: 640 }, hasTouch: true, opener: "Thêm", dialog: "Các mục khác" },
] as const;

for (const device of viewports) test.describe(device.name, () => {
  test.use({ viewport: device.viewport, hasTouch: device.hasTouch, timezoneId: "UTC", acceptDownloads: true });
  test("báo cáo năm từ trang Tổng kết, cùng kỳ và xuất CSV chỉ chứa số liệu", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-07-01T12:00:00Z"));
    await page.addInitScript(() => {
      localStorage.setItem("cfop-language", "vi");
      const common = { eventId: "333", input: "secret scramble", inputKind: "scramble", inspectionMs: 0, moves: 0, solution: "", note: "secret note", tags: [], phaseSplits: [], source: "manual", penalty: "none" };
      const history = [
        ...Array.from({ length: 10 }, (_, index) => ({ ...common, id: `current-${index}`, createdAt: Date.UTC(2026, 0, 2) + index, elapsedMs: 10000 })),
        { ...common, id: "current-dnf", createdAt: Date.UTC(2026, 6, 1), elapsedMs: 0, penalty: "DNF" },
        ...Array.from({ length: 10 }, (_, index) => ({ ...common, id: `prior-${index}`, createdAt: Date.UTC(2025, 0, 2) + index, elapsedMs: 15000 })),
        { ...common, id: "late-prior", createdAt: Date.UTC(2025, 11, 31), elapsedMs: 1000 },
        { ...common, id: "named", createdAt: Date.UTC(2025, 0, 3), elapsedMs: 5000, eventId: "222", sessionId: "private-session-id" },
        { ...common, id: "other-222", createdAt: Date.UTC(2025, 0, 4), elapsedMs: 7000, eventId: "222" },
      ];
      localStorage.setItem("cfop-solve-history-v1", JSON.stringify(history));
      localStorage.setItem("cfop-solve-sessions-v1", JSON.stringify([
        { id: "private-session-id", name: "Tên phiên riêng", kind: "normal", eventId: "222", createdAt: Date.UTC(2025, 0, 1) },
        { id: "practice:oll", name: "Luyện OLL", kind: "practice", eventId: "333", createdAt: Date.UTC(2025, 0, 1) },
      ]));
    });

    await page.goto("/coach");
    const historyBefore = await page.evaluate(() => localStorage.getItem("cfop-solve-history-v1"));
    await page.getByRole("button", { name: device.opener, exact: true }).click();
    const catalogue = page.getByRole("dialog", { name: device.dialog }).locator("[data-feature-finder]");
    await catalogue.getByRole("searchbox").fill("tong ket nam");
    await catalogue.getByRole("link", { name: "Tổng kết năm", exact: true }).click();
    await expect(page).toHaveURL(/\/recap$/);
    const report = page.getByRole("region", { name: "Báo cáo luyện tập theo năm" });
    await expect(report.getByText(/Năm đang diễn ra/)).toBeVisible();
    const selected = report.getByRole("heading", { name: "Năm 2026 đã chọn" }).locator("..");
    const prior = report.getByRole("heading", { name: "Kỳ trước (2025)" }).locator("..");
    await expect(selected.getByText("11", { exact: true })).toBeVisible();
    await expect(prior.getByText("15s", { exact: true })).toHaveCount(2);
    await expect(prior.getByText("1s", { exact: true })).toHaveCount(0);
    const progress = report.getByRole("region", { name: "Thay đổi theo từng nội dung" });
    const three = progress.getByRole("heading", { name: "3×3×3", exact: true }).locator("..");
    const two = progress.getByRole("heading", { name: "2×2×2", exact: true }).locator("..");
    await expect(three.getByText("Trung vị thay đổi -33%", { exact: true })).toBeVisible();
    await expect(three.getByText("2026: 10/11 hợp lệ · DNF 1", { exact: true })).toBeVisible();
    await expect(two.getByText("Chưa đủ mẫu hoặc trung vị không dương", { exact: true })).toBeVisible();

    const year = report.getByRole("combobox", { name: "Năm", exact: true });
    expect((await year.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await year.click();
    await page.getByRole("option", { name: "2025", exact: true }).click();
    await expect(report.getByText(/So hai năm lịch trọn vẹn/)).toBeVisible();
    await expect(report.getByRole("heading", { name: "Năm 2025 đã chọn" }).locator("..").getByText("1s", { exact: true })).toBeVisible();

    await report.getByRole("combobox", { name: "Nội dung bấm giờ" }).click();
    await page.getByRole("option", { name: "2×2×2", exact: true }).click();
    await report.getByRole("combobox", { name: "Phiên thường" }).click();
    await page.getByRole("option", { name: "Tên phiên riêng", exact: true }).click();
    await expect(report.getByRole("heading", { name: "Năm 2025 đã chọn" }).locator("..").getByText("5s", { exact: true })).toBeVisible();
    await expect(two.getByText("2025: 1/1 hợp lệ · DNF 0", { exact: true })).toBeVisible();
    const downloaded = page.waitForEvent("download");
    await report.getByRole("button", { name: "Tải báo cáo CSV" }).click();
    const file = await downloaded;
    expect(file.suggestedFilename()).toBe("cfop-yearly-2025-222.csv");
    const stream = await file.createReadStream();
    if (!stream) throw new Error("Missing CSV download stream");
    let csv = "";
    for await (const chunk of stream) csv += chunk.toString();
    expect(csv).toContain('"selected","2025","222","named_normal","full_calendar_year"');
    expect(csv).not.toContain("private-session");
    expect(csv).not.toContain("Tên phiên");
    expect(csv).not.toContain("secret");
    expect(await page.evaluate(() => localStorage.getItem("cfop-solve-history-v1"))).toBe(historyBefore);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(2);
    expect(await report.evaluate(node => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(2);
  });
});
