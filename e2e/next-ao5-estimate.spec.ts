import { expect, test } from "@playwright/test";

const longSessionName = "W".repeat(40);

const viewports = [
  { name: "desktop", viewport: { width: 1440, height: 900 }, hasTouch: false, opener: "Tìm tính năng", dialog: "Tìm tính năng" },
  { name: "tablet", viewport: { width: 768, height: 1024 }, hasTouch: true, opener: "Tìm tính năng", dialog: "Tìm tính năng" },
  { name: "narrow phone", viewport: { width: 320, height: 640 }, hasTouch: true, opener: "Thêm", dialog: "Các mục khác" },
] as const;

for (const device of viewports) test.describe(device.name, () => {
  test.use({ viewport: device.viewport, hasTouch: device.hasTouch });
  test("mở ước tính Ao5 từ danh mục và chỉ đọc dữ liệu đúng phiên", async ({ page }) => {
    await page.addInitScript(sessionName => {
      const now = Date.now();
      const common = { eventId: "333", input: "R U", inputKind: "scramble", inspectionMs: 0, moves: 0, solution: "", note: "", tags: [], phaseSplits: [], source: "manual" };
      localStorage.setItem("cfop-language", "vi");
      localStorage.setItem("cfop-solve-history-v1", JSON.stringify([
        ...Array.from({ length: 24 }, (_, index) => ({ ...common, id: `normal-${index}`, createdAt: now - 1_000 * (index + 3), elapsedMs: 15_000, penalty: "none" })),
        ...Array.from({ length: 30 }, (_, index) => ({ ...common, id: `practice-${index}`, createdAt: now - index * 10, elapsedMs: 1_000, penalty: "none", sessionId: "practice:oll" })),
        ...Array.from({ length: 30 }, (_, index) => ({ ...common, id: `other-${index}`, createdAt: now - index * 10, elapsedMs: 1_000, penalty: "none", eventId: "222" })),
        { ...common, id: "named-one", sessionId: "regular", createdAt: now, elapsedMs: 9000, penalty: "none" },
      ]));
      localStorage.setItem("cfop-solve-sessions-v1", JSON.stringify([
        { id: "regular", name: sessionName, eventId: "333", kind: "normal", createdAt: now - 100_000 },
        { id: "practice:oll", name: "Luyện OLL", eventId: "333", kind: "practice", createdAt: now - 100_000 },
      ]));
      // The Results summary is hidden in focus layout; Finder must still open the exact view.
      localStorage.setItem("cfop-layout-v1", JSON.stringify({ history: { preset: "focus" } }));
    }, longSessionName);
    await page.goto("/coach");
    const snapshot = await page.evaluate(() => ({
      history: localStorage.getItem("cfop-solve-history-v1"),
      sessions: localStorage.getItem("cfop-solve-sessions-v1"),
    }));
    const opener = page.getByRole("button", { name: device.opener, exact: true });
    await opener.click();
    const catalogue = page.getByRole("dialog", { name: device.dialog }).locator("[data-feature-finder]");
    await catalogue.getByRole("searchbox").fill("ao5 du bao");
    await expect(catalogue.getByRole("link")).toHaveCount(1);
    await catalogue.getByRole("link", { name: "Ước tính Ao5 kế tiếp" }).click();
    await expect(page).toHaveURL(/\/history\?view=ao5$/);
    const panel = page.getByRole("region", { name: "Ước tính Ao5 kế tiếp" });
    // All 24 ordinary attempts are 15.00s: all 20 scenarios yield 15.00s,
    // which is strictly sub-20 but not strictly sub-15 or sub-10.
    for (const [label, hits] of [["Sub-20", 20], ["Sub-15", 0], ["Sub-10", 0]] as const) {
      const card = panel.getByText(label, { exact: true }).locator("..");
      await expect(card.getByText(`${hits}/20 trường hợp dưới mốc`, { exact: true })).toBeVisible();
    }
    await expect(panel.getByText("20/20 trường hợp dưới mốc", { exact: true })).toHaveCount(1);
    await expect(panel.getByText("0/20 trường hợp dưới mốc", { exact: true })).toHaveCount(2);
    await expect(panel.getByText(/không phải xác suất chắc chắn/)).toBeVisible();
    const select = panel.getByRole("combobox", { name: "Phiên 3×3 thường" });
    expect((await select.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await select.click();
    await expect(page.getByRole("option", { name: "Luyện OLL" })).toHaveCount(0);
    await page.getByRole("option", { name: longSessionName, exact: true }).click();
    await expect(select).toContainText(longSessionName);
    await expect(select).toHaveAccessibleName("Phiên 3×3 thường");
    const selectBounds = (await select.boundingBox())!;
    expect(selectBounds.x + selectBounds.width).toBeLessThanOrEqual(device.viewport.width);
    if (device.viewport.width === 320) {
      const value = select.locator("span").first();
      expect(await value.evaluate(element => ({ overflow: getComputedStyle(element).overflow, textOverflow: getComputedStyle(element).textOverflow, clipped: element.scrollWidth > element.clientWidth }))).toEqual({ overflow: "hidden", textOverflow: "ellipsis", clipped: true });
    }
    await expect(panel.getByText(/Cần thêm 3 lượt đủ điều kiện/)).toBeVisible();
    await expect(panel.getByText("Sub-20", { exact: true })).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(2);
    expect(await page.evaluate(() => ({
      history: localStorage.getItem("cfop-solve-history-v1"),
      sessions: localStorage.getItem("cfop-solve-sessions-v1"),
    }))).toEqual(snapshot);
    await page.getByRole("link", { name: "Về Kết quả" }).click();
    await expect(page).toHaveURL(/\/history$/);
    await page.getByRole("link", { name: "Ước tính Ao5 kế tiếp" }).click();
    await expect(page).toHaveURL(/\/history\?view=ao5$/);
    await expect(panel.getByText("20/20 trường hợp dưới mốc", { exact: true })).toBeVisible();
  });
});
