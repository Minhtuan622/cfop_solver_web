import { expect, test } from "@playwright/test";
import { measuredEntries } from "../client/src/features/coach/lib/coachCaseInsights.fixtures";

for (const width of [390, 768, 1280]) {
  test(`Measured Coach case opens exact review at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.addInitScript(entries => {
      localStorage.setItem("cfop-language", "vi");
      localStorage.setItem("cfop-solve-history-v1", JSON.stringify(entries));
    }, measuredEntries(Date.now()));
    await page.goto("/coach");
    const card = page.getByRole("region", { name: "Case OLL/PLL nên xem lại" });
    const link = card.getByRole("link", { name: "Ôn case OLL-26" });
    await expect(link).toBeVisible();
    await expect(card.getByText(/9\/9 trace qua kiểm tra/)).toBeVisible();
    expect((await link.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(2);
    await link.focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/learn\/review\?lane=cfop&case=OLL-26$/);
    await expect(page.getByRole("heading", { name: /^OLL 26/ })).toBeVisible();
  });
}
