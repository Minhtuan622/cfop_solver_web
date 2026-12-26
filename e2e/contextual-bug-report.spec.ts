import { expect, test, type Page } from "@playwright/test";
import { pickView } from "./helpers/pickView";

async function assertBlankReport(popup: Page, vi: boolean, area: "solver" | "timer") {
  await expect(popup).toHaveURL(new RegExp(`/report-bug\\?category=${area}$`));
  const section = popup.getByRole("region", { name: vi ? "Mô tả lỗi" : "Describe the bug" });
  await expect(section.getByRole("combobox")).toContainText(
    area === "solver" ? vi ? "Bộ giải" : "Solver" : vi ? "Bấm giờ và lịch sử" : "Timer and history",
  );
  await expect(section.getByLabel(vi ? /Tóm tắt/ : /Summary/)).toHaveValue("");
  await expect(section.getByLabel(vi ? /Các bước để gặp lỗi/ : /Steps to reproduce/)).toHaveValue("");
  const device = section.getByRole("checkbox", { name: vi ? "Đính kèm thông tin thiết bị" : "Attach device info" });
  await expect(device).not.toBeChecked();
  await expect(section.getByText(vi ? /issue sẽ công khai/ : /issues are public if you post them/)).toBeVisible();
  expect(await popup.evaluate(() => ({ opener: Boolean(window.opener), referrer: document.referrer }))).toEqual({ opener: false, referrer: "" });
  expect(await popup.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  await device.focus();
  await popup.keyboard.press("Space");
  await expect(device).toBeChecked();
  // Do not submit or open an external issue during this test.
  await popup.close();
}

for (const viewport of [
  { width: 320, height: 640, hasTouch: true, vi: true },
  { width: 820, height: 1180, hasTouch: true, vi: false },
  { width: 1440, height: 900, hasTouch: false, vi: false },
] as const) {
  test.describe(`Solver failure report ${viewport.width}×${viewport.height}`, () => {
    test.use({
      viewport: { width: viewport.width, height: viewport.height },
      hasTouch: viewport.hasTouch,
      isMobile: viewport.hasTouch,
    });
    test("opens an empty contextual report in a new tab, preserving the source input", async ({ page }) => {
      await page.addInitScript(language => localStorage.setItem("cfop-language", language), viewport.vi ? "vi" : "en");
      await page.goto("/learn/solve");
      await page.getByRole("button", { name: /^CFOP/ }).click();
      await pickView(page, viewport.vi ? "Ký hiệu scramble" : "Scramble notation");
      const input = page.locator("#home-scramble");
      const invalid = "Q-private-test";
      await input.fill(invalid);
      await page.getByRole("button", { name: viewport.vi ? "Giải khối của tôi" : "Solve my cube" }).click();
      const report = page.getByRole("link", { name: viewport.vi ? "Báo lỗi này (mở tab mới)" : "Report this problem (opens a new tab)" });
      await expect(report).toBeVisible();
      await expect(report).toHaveAttribute("href", "/report-bug?category=solver");
      expect((await report.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      expect((await report.boundingBox())!.width).toBeGreaterThanOrEqual(44);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
      const pendingPopup = page.context().waitForEvent("page");
      if (viewport.hasTouch) await report.tap();
      else {
        await report.focus();
        await page.keyboard.press("Enter");
      }
      await assertBlankReport(await pendingPopup, viewport.vi, "solver");
      await expect(input).toHaveValue(invalid);
      await expect(page).toHaveURL(/\/learn\/solve$/);
    });
  });
}

test("a failed practice scramble offers the Timer context without activating the stopwatch", async ({ page }) => {
  // The practice data is lazily loaded. Simulate its network failure, not a fake UI error.
  await page.addInitScript(() => {
    localStorage.setItem("cfop-language", "en");
    localStorage.setItem("cfop-timer-event", "333");
    localStorage.setItem("cfop-timer-practice", "zbll");
  });
  let blocked = false;
  await page.route(/\/directCaseCatalogData(?:\.ts|-[^/]+\.js)(?:\?.*)?$/, route => {
    blocked = true;
    return route.abort();
  });
  await page.goto("/timer");
  await expect(page.getByText("Could not generate a scramble for this event. Please retry.")).toBeVisible();
  expect(blocked).toBe(true);
  const report = page.getByRole("link", { name: "Report this problem (opens a new tab)" });
  await expect(report).toHaveAttribute("href", "/report-bug?category=timer");
  const pendingPopup = page.context().waitForEvent("page");
  await report.focus();
  await page.keyboard.press("Enter");
  await assertBlankReport(await pendingPopup, false, "timer");
  await expect(page).toHaveURL(/\/timer$/);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("cfop-solve-history-v1") ?? "[]"))).toEqual([]);
});
