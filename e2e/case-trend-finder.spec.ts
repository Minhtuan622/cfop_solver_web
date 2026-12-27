import { expect, test } from "@playwright/test";
for (const device of [
  { width: 320, height: 640, touch: true, opener: "Thêm" },
  { width: 820, height: 1180, touch: true, opener: "Tìm tính năng" },
  { width: 1440, height: 900, touch: false, opener: "Tìm tính năng" },
] as const) {
  test.describe(`${device.width}×${device.height} direct case trend`, () => {
    test.use({ viewport: { width: device.width, height: device.height }, hasTouch: device.touch, isMobile: device.touch });
    test("opens the exact read-only trend in three actions without changing relay or history", async ({ page }) => {
      await page.addInitScript(() => {
        localStorage.setItem("cfop-language", "vi");
        localStorage.setItem("cfop-timer-relay", "relay-2-4");
        localStorage.setItem("cfop-timer-event", "333");
        localStorage.setItem("cfop-layout-v1", JSON.stringify({ timer: { preset: "focus" } }));
        localStorage.setItem("cfop-solve-history-v1", JSON.stringify([{
          id: "recorded-case", createdAt: Date.now() - 10000, elapsedMs: 3000, eventId: "333", source: "manual", inputKind: "scramble",
          input: "R U R' U R U2 R'", tags: ["OLL-26"], sessionId: "practice:oll", penalty: "none",
          inspectionMs: 0, moves: 0, solution: "", note: "", phaseSplits: [],
        }]));
        localStorage.setItem("cfop-solve-sessions-v1", JSON.stringify([{ id: "practice:oll", eventId: "333", kind: "practice", name: "Luyện OLL", createdAt: Date.now() - 100000 }]));
      });
      await page.goto("/coach");
      const snapshot = () => page.evaluate(() => ["cfop-timer-relay", "cfop-timer-event", "cfop-layout-v1", "cfop-solve-history-v1", "cfop-solve-sessions-v1"].map(key => localStorage.getItem(key)));
      const before = await snapshot();
      const opener = page.getByRole("button", { name: device.opener, exact: true });
      if (device.touch) await opener.tap(); else { await opener.focus(); await page.keyboard.press("Enter"); }
      const finder = page.locator("[data-feature-finder]");
      await finder.getByRole("searchbox").fill("xu huong luyen case");
      const link = finder.getByRole("link", { name: "Xu hướng luyện case theo thời gian" });
      await expect(link).toHaveAttribute("href", "/timer?view=case-trend");
      await expect(finder.getByRole("link")).toHaveCount(1);
      expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      if (device.touch) await link.tap(); else await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/\/timer\?view=case-trend$/);
      await expect(page.getByRole("heading", { name: "Xu hướng luyện case theo thời gian", level: 1 })).toBeVisible();
      const card = page.getByRole("region", { name: "Xu hướng luyện case theo thời gian" });
      await expect(card.getByText("1/1 lượt hợp lệ")).toBeVisible();
      expect((await card.getByRole("combobox", { name: "Nguồn thời gian" }).boundingBox())!.height).toBeGreaterThanOrEqual(44);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(2);
      expect(await snapshot()).toEqual(before);
      await expect(page.getByRole("link", { name: "Về Bấm giờ" })).toHaveAttribute("href", "/timer");
    });
  });
}
