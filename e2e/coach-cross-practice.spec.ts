import { expect, test } from "@playwright/test";

for (const width of [390, 768, 1280]) {
  test(`Coach Cross-only local drill at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/coach");
    const originalHistory = await page.evaluate(() => localStorage.getItem("cfop-solve-history-v1"));
    // Chưa có dữ liệu nên bài chuyên sâu đang gấp: mở ra trước.
    await page.getByText("Bài luyện chuyên sâu (tùy chọn)").click();
    const section = page.getByRole("region", { name: "Luyện Cross riêng" });
    const open = section.getByRole("button", { name: "Mở bài luyện Cross" });
    await expect(open).toBeVisible();
    expect((await open.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    await open.click();
    const start = section.getByRole("button", { name: "Bắt đầu Cross" });
    await expect(start).toBeVisible({ timeout: 30_000 });
    await expect(section.getByTestId("coach-cross-scramble")).not.toBeEmpty();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(2);
    await start.focus();
    await page.keyboard.press("Enter");
    const stop = section.getByRole("button", { name: "Dừng Cross" });
    await expect(stop).toBeVisible();
    await page.waitForTimeout(150);
    await page.keyboard.press("Enter");
    await expect(section.getByRole("button", { name: "Lưu Cross đúng" })).toBeVisible();
    await expect(section.getByText(/0 lượt đã lưu/)).toBeVisible();
    await section.getByRole("button", { name: "Lưu Cross đúng" }).click();
    await expect(section.getByText(/1 lượt đã lưu · 1 đúng tự xác nhận · 0 DNF/)).toBeVisible();
    await page.reload();
    await expect(section.getByText(/1 lượt đã lưu · 1 đúng tự xác nhận · 0 DNF/)).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem("cfop-solve-history-v1"))).toBe(originalHistory);
  });
}
