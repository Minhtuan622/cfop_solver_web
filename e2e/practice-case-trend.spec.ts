import { expect, test } from "@playwright/test";

const viewports = [
  { name: "desktop", viewport: { width: 1440, height: 900 }, hasTouch: false },
  { name: "tablet", viewport: { width: 768, height: 1024 }, hasTouch: true },
  { name: "narrow phone", viewport: { width: 320, height: 640 }, hasTouch: true },
] as const;

for (const device of viewports) test.describe(device.name, () => {
  test.use({ viewport: device.viewport, hasTouch: device.hasTouch });
  test("lượt luyện case đã lưu, tách nguồn thời gian và kiểm đề", async ({ page }) => {
    await page.addInitScript(() => {
      const now = Date.now(), day = 86_400_000;
      // Exact inverse of catalog OLL-26 (AUF 0), and exact recorded Timer metadata.
      const common = {
        eventId: "333", source: "manual", inputKind: "scramble", input: "R U R' U R U2 R'",
        tags: ["OLL-26"], sessionId: "practice:oll", penalty: "none", inspectionMs: 0, moves: 0,
        solution: "", note: "", phaseSplits: [],
      };
      const records = [
        ...Array.from({ length: 5 }, (_, i) => ({ ...common, id: `recent-${i}`, createdAt: now - day, elapsedMs: 2000 + i * 1000 })),
        { ...common, id: "penalty", createdAt: now - day, elapsedMs: 2000, penalty: "+2" },
        { ...common, id: "dnf", createdAt: now - day, elapsedMs: 0, penalty: "DNF" },
        ...Array.from({ length: 5 }, (_, i) => ({ ...common, id: `older-${i}`, createdAt: now - 8 * day, elapsedMs: 8000 + i * 1000 })),
        { ...common, id: "wrong-scramble", createdAt: now - day, elapsedMs: 1000, input: "R U" },
        { ...common, id: "bluetooth", createdAt: now - day, elapsedMs: 1000, source: "bluetooth" },
        { ...common, id: "ordinary", createdAt: now - day, elapsedMs: 1000, sessionId: undefined },
        { ...common, id: "wrong-event", createdAt: now - day, elapsedMs: 1000, sessionId: "practice:oh", eventId: "333oh" },
      ];
      localStorage.setItem("cfop-language", "vi");
      localStorage.setItem("cfop-solve-history-v1", JSON.stringify(records));
      localStorage.setItem("cfop-solve-sessions-v1", JSON.stringify([
        { id: "practice:oll", eventId: "333", kind: "practice", name: "Luyện OLL", createdAt: now - 20 * day },
        { id: "practice:oh", eventId: "333oh", kind: "practice", name: "Luyện OH", createdAt: now - 20 * day },
      ]));
      localStorage.setItem("cfop-timer-event", "333");
      localStorage.setItem("cfop-timer-session-333", "default");
      localStorage.setItem("cfop-layout-v1", JSON.stringify({ timer: { preset: "focus" } }));
    });
    await page.goto("/timer");
    const snapshot = await page.evaluate(() => localStorage.getItem("cfop-solve-history-v1"));
    await page.getByRole("button", { name: "Tùy chọn", exact: true }).click();
    await page.getByRole("button", { name: "Phân tích", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Phân tích" });
    const card = dialog.getByRole("region", { name: "Xu hướng luyện case theo thời gian" });
    await expect(card.getByText("6/7 lượt hợp lệ")).toBeVisible();
    await expect(card.getByText("5/5 lượt hợp lệ")).toBeVisible();
    await expect(card.getByText("DNF: 1 · +2: 1")).toBeVisible();
    await expect(card.getByText("Chênh trung vị kỳ này − kỳ trước: -6s")).toBeVisible();
    await expect(card.getByText(/Bỏ 1 lượt có đề không khớp/)).toBeVisible();
    await expect(card.getByText(/không chứng minh tốc độ xoay thực tế/)).toBeVisible();
    const source = card.getByRole("combobox", { name: "Nguồn thời gian" });
    expect((await source.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await source.click();
    await page.getByRole("option", { name: "Đồng hồ Bluetooth" }).click();
    await expect(card.getByText("1/1 lượt hợp lệ")).toBeVisible();
    await expect(card.getByText(/Cần ít nhất 5 lượt hợp lệ mỗi kỳ/)).toBeVisible();
    await expect(card.getByText(/Chênh trung vị/)).toHaveCount(0);
    expect(await card.evaluate(node => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(2);
    expect(await page.evaluate(() => localStorage.getItem("cfop-solve-history-v1"))).toBe(snapshot);
  });
});
