import { expect, test, type Page } from "@playwright/test";

async function seedHistory(page: Page, hideDetail: boolean) {
  await page.addInitScript(hideDetail => {
    localStorage.setItem("cfop-layout-v1", JSON.stringify({ history: { preset: "focus", overrides: { detail: !hideDetail } } }));
    const solve = { createdAt: Date.now(), inputKind: "scramble", inspectionMs: 0, penalty: "none", solution: "", moves: 0, note: "", tags: [], phaseSplits: [], eventId: "333", source: "manual" };
    localStorage.setItem("cfop-solve-history-v1", JSON.stringify([
      { ...solve, id: "other", elapsedMs: 20_000, input: "F R" },
      { ...solve, id: "target", elapsedMs: 12_340, input: "R U" },
    ]));
  }, hideDetail);
}

test.describe("History detail access on touch devices", () => {
  test.use({ hasTouch: true, isMobile: true });

  for (const viewport of [{ width: 320, height: 640 }, { width: 820, height: 1180 }, { width: 1180, height: 820 }]) {
    test(`a ${viewport.width}×${viewport.height} viewport opens and dismisses the exact solve`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await seedHistory(page, true);
      await page.goto("/history");
      const before = await page.evaluate(() => localStorage.getItem("cfop-solve-history-v1"));
      const row = page.getByRole("region", { name: /Danh sách lượt giải/ }).getByRole("button", { name: /^12\.34/ });
      await expect(row).toHaveAttribute("aria-haspopup", "dialog");
      await row.tap();
      const dialog = page.getByRole("dialog", { name: "Chi tiết lượt giải" });
      const close = dialog.getByRole("button", { name: "Đóng chi tiết" });
      const compare = dialog.getByTestId("history-video-preview");
      await expect(compare).toHaveAttribute("href", "/video#solve=target");
      await expect(page.getByTestId("history-video-preview")).toHaveCount(1);
      await expect(close).toBeVisible();
      const box = (await close.boundingBox())!;
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(await dialog.evaluate(node => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
      await close.tap();
      await expect(dialog).toBeHidden();
      await expect(row).toBeFocused();
      await row.press("Enter");
      await expect(dialog).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await expect(row).toBeFocused();
      expect(await page.evaluate(() => localStorage.getItem("cfop-solve-history-v1"))).toBe(before);
    });
  }

  test("wide touch tablet with visible details keeps an inline panel", async ({ page }) => {
    await page.setViewportSize({ width: 1180, height: 820 });
    await seedHistory(page, false);
    await page.goto("/history");
    const list = page.getByRole("region", { name: /Danh sách lượt giải/ });
    const row = list.getByRole("button", { name: /^12\.34/ });
    await expect(row).not.toHaveAttribute("aria-haspopup", "dialog");
    await row.tap();
    const panel = page.getByRole("region", { name: "Chi tiết lượt giải" });
    await expect(panel.getByTestId("history-video-preview")).toHaveAttribute("href", "/video#solve=target");
    await expect(page.getByRole("dialog", { name: "Chi tiết lượt giải" })).toHaveCount(0);
    await expect(page.getByTestId("history-video-preview")).toHaveCount(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  });
});
