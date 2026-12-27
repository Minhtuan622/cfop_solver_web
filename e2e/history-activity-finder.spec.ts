import { expect, test } from "@playwright/test";

for (const device of [
  { width: 320, height: 640, touch: true, opener: "Thêm" },
  { width: 820, height: 1180, touch: true, opener: "Tìm tính năng" },
  { width: 1440, height: 900, touch: false, opener: "Tìm tính năng" },
] as const) {
  test.describe(`${device.width}×${device.height} activity shortcut`, () => {
    test.use({ viewport: { width: device.width, height: device.height }, hasTouch: device.touch, isMobile: device.touch });
    test("opens real calendar and hours with History summary hidden, chooses day, shows only its solves", async ({ page }) => {
      await page.addInitScript(() => {
        localStorage.setItem("cfop-language", "vi");
        localStorage.setItem("cfop-layout-v1", JSON.stringify({ history: { preset: "focus", overrides: { summary: false } } }));
        const today = new Date();
        today.setHours(12, 0, 0, 0);
        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);
        const common = { eventId: "333", source: "manual", inputKind: "scramble", input: "R U", tags: [], penalty: "none",
          inspectionMs: 0, moves: 0, solution: "", note: "", phaseSplits: [] };
        localStorage.setItem("cfop-solve-history-v1", JSON.stringify([
          { ...common, id: "today", createdAt: today.getTime(), elapsedMs: 12340 },
          { ...common, id: "yesterday", createdAt: yesterday.getTime(), elapsedMs: 15670 },
        ]));
      });
      await page.goto("/");
      const snapshot = () => page.evaluate(() => ["cfop-layout-v1", "cfop-solve-history-v1"].map(key => localStorage.getItem(key)));
      const before = await snapshot();
      const opener = page.getByRole("button", { name: device.opener, exact: true });
      if (device.touch) await opener.tap(); else { await opener.focus(); await page.keyboard.press("Enter"); }
      const finder = page.locator("[data-feature-finder]");
      await finder.getByRole("searchbox").fill("lich luyen tap");
      const link = finder.getByRole("link", { name: "Lịch và khung giờ luyện", exact: true });
      await expect(finder.getByRole("link")).toHaveCount(1);
      await expect(link).toHaveAttribute("href", "/history?view=activity");
      expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      if (device.touch) await link.tap(); else await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/\/history\?view=activity$/);
      await expect(page.getByRole("heading", { name: "Lịch và khung giờ luyện", level: 1 })).toBeVisible();
      const calendar = page.getByRole("region", { name: "Lịch luyện tập 6 tháng" });
      await expect(calendar.getByText(/2 ngày có luyện, 2 lượt giải/)).toBeVisible();
      await expect(page.getByRole("region", { name: "Khung giờ luyện" }).getByText(/12 giờ/)).toBeVisible();
      const select = calendar.getByRole("combobox", { name: "Chọn ngày luyện" });
      expect((await select.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      // The newest real date is the first selectable day, accessible without tiny chart cells.
      if (device.touch) {
        await select.selectOption({ index: 1 });
      } else {
        await select.focus();
        await select.press("ArrowDown");
      }
      const show = calendar.getByRole("button", { name: "Xem các lượt" });
      await expect(show).toBeVisible();
      expect((await show.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(2);
      if (device.touch) await show.tap(); else await show.press("Enter");
      await expect(page).toHaveURL(/\/history$/);
      const list = page.getByRole("region", { name: /Danh sách lượt giải/ });
      await expect(list.getByText(/Đang xem các lượt ngày/)).toBeVisible();
      await expect(list.getByRole("button", { name: /12\.34/ })).toBeVisible();
      await expect(list.getByRole("button", { name: /15\.67/ })).toHaveCount(0);
      await list.getByRole("button", { name: "Bỏ lọc ngày" }).click();
      await expect(list.getByRole("button", { name: /15\.67/ })).toBeVisible();
      expect(await snapshot()).toEqual(before);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(2);
    });
  });
}

// A direct URL can be reopened in a browser history entry carrying old view
// state. Its explicit date has priority, even over a stale search filter.
test("an explicit activity day overrides stale History state and is consumed once", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.addInitScript(() => {
    localStorage.setItem("cfop-language", "vi");
    localStorage.setItem("cfop-layout-v1", JSON.stringify({ history: { preset: "focus" } }));
    const common = { eventId: "333", source: "manual", inputKind: "scramble", input: "R U", tags: [],
      penalty: "none", inspectionMs: 0, moves: 0, solution: "", note: "", phaseSplits: [] };
    localStorage.setItem("cfop-solve-history-v1", JSON.stringify([
      { ...common, id: "chosen", createdAt: new Date("2026-12-20T12:00:00").getTime(), elapsedMs: 12340 },
      { ...common, id: "other", createdAt: new Date("2026-12-19T12:00:00").getTime(), elapsedMs: 15670 },
    ]));
    if (new URLSearchParams(location.search).has("day")) {
      history.replaceState({
        ...history.state,
        cfopHistoryView: {
          filter: { query: "stale search", tag: "all", eventFilter: "all", sessionFilter: "all", rangeDays: "all" },
          dayFilter: null, visibleCount: 1, listOpen: false, paneScroll: 999,
        },
      }, "");
    }
  });
  await page.goto("/history?day=2026-12-20");
  await expect(page).toHaveURL(/\/history$/);
  const list = page.getByRole("region", { name: /Danh sách lượt giải/ });
  await expect(list.getByText("Đang xem các lượt ngày 20/12/2026")).toBeVisible();
  await expect(list.getByRole("button", { name: /12\.34/ })).toBeVisible();
  await expect(list.getByRole("button", { name: /15\.67/ })).toHaveCount(0);
  await list.getByRole("button", { name: "Bỏ lọc ngày" }).click();
  await expect(list.getByRole("button", { name: /15\.67/ })).toBeVisible();
  await page.reload();
  await expect(page).toHaveURL(/\/history$/);
  await expect(list.getByRole("button", { name: "Bỏ lọc ngày" })).toHaveCount(0);
  await expect(list.getByRole("button", { name: /12\.34/ })).toBeVisible();
  await expect(list.getByRole("button", { name: /15\.67/ })).toBeVisible();
});
