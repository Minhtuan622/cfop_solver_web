import { expect, test, type Page } from "@playwright/test";

async function prepareTimer(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem("cfop-timer-event", "333");
    localStorage.setItem("cfop-timer-inspection", "off");
    localStorage.setItem("cfop-timer-hold-ms", "0");
  });
  await page.goto("/timer");
  await expect(page.locator(".cfop-digits-text")).toBeVisible();
}

async function enableSplits(page: Page) {
  await page.locator("[data-page-options]").first().click();
  const group = page.getByRole("radiogroup", { name: "Ghi mốc CFOP thủ công" });
  await expect(group.getByRole("radio", { name: "Tắt" })).toHaveAttribute("aria-checked", "true");
  await group.getByRole("radio", { name: "Bật ghi mốc" }).click();
  await expect(page.getByText(/Ghi mốc CFOP đang bật/)).toBeVisible();
}

async function expectOneMeasuredSolve(page: Page) {
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("cfop-solve-history-v1") ?? "[]").length)).toBe(1);
  const [entry] = await page.evaluate(() => JSON.parse(localStorage.getItem("cfop-solve-history-v1") ?? "[]") as {
    elapsedMs: number;
    eventId: string;
    source: string;
    penalty: string;
    phaseSplits: { phase: string; markedAtMs: number; elapsedMs: number }[];
  }[]);
  expect(entry.eventId).toBe("333");
  expect(entry.source).toBe("manual");
  expect(entry.penalty).toBe("none");
  expect(entry.phaseSplits.map(split => split.phase)).toEqual(["Cross", "F2L", "OLL", "PLL"]);
  expect(entry.phaseSplits.every(split => split.elapsedMs > 0)).toBe(true);
  expect(entry.phaseSplits.reduce((sum, split) => sum + split.elapsedMs, 0)).toBe(entry.elapsedMs);
  expect(entry.phaseSplits[3].markedAtMs).toBe(entry.elapsedMs);
}

test("khối thường: bật ghi mốc 3×3, bấm S ba lần, dừng bình thường và Coach nhận mẫu", async ({ page }) => {
  await prepareTimer(page);
  await enableSplits(page);
  // Tablet-size layout retains the same keyboard controls.
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.keyboard.press("Space");
  for (const phase of ["Cross", "F2L", "OLL"]) {
    await expect(page.getByRole("button", { name: `Xong ${phase}` })).toBeVisible();
    await page.waitForTimeout(150);
    await page.keyboard.press("KeyS");
  }
  await expect(page.getByText("Xong PLL: dừng như thường")).toBeVisible();
  await page.waitForTimeout(150);
  await page.keyboard.press("Space");
  await expectOneMeasuredSolve(page);

  // Mode stays local to this Timer visit, but is not exposed for another event.
  await expect(page.getByText(/Ghi mốc CFOP đang bật/)).toBeVisible();
  // Loại khối chọn 2×2/3×3; Kiểu giải chỉ chọn variant Thường/OH/BLD…
  const puzzle = page.getByRole("combobox", { name: "Loại khối" });
  await puzzle.click();
  await page.getByRole("option", { name: "2×2×2", exact: true }).click();
  await expect(puzzle).toContainText("2×2×2");
  await expect.poll(() => page.evaluate(() => localStorage.getItem("cfop-timer-event"))).toBe("222");
  await page.locator("[data-page-options]").first().click();
  const options = page.getByRole("dialog", { name: "Tùy chọn" });
  const marks = options.getByRole("radiogroup", { name: "Ghi mốc CFOP thủ công" });
  await expect(options).toBeVisible();
  await expect(marks).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(options).toBeHidden();
  await puzzle.click();
  await page.getByRole("option", { name: "3×3×3", exact: true }).click();
  await expect(puzzle).toContainText("3×3×3");
  await expect.poll(() => page.evaluate(() => localStorage.getItem("cfop-timer-event"))).toBe("333");
  await page.locator("[data-page-options]").first().click();
  await expect(marks).toBeVisible();
  await options.getByLabel("Chế độ luyện").click();
  await page.getByRole("option", { name: "Luyện OLL (57 trường hợp)", exact: true }).click();
  await expect.poll(() => page.evaluate(() => localStorage.getItem("cfop-timer-practice"))).toBe("oll");
  await expect(options).toBeVisible();
  await expect(marks).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("practice-case")).toBeVisible();

  await page.goto("/coach");
  await expect(page.getByText(/1\/1 lượt hợp lệ có đủ 4 mốc/)).toBeVisible();
});

test.describe("ghi mốc trên điện thoại", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test("chạm nút ghi mốc không dừng đồng hồ; dừng bằng vùng đồng hồ", async ({ page }) => {
    await prepareTimer(page);
    await enableSplits(page);
    await page.locator(".cfop-digits-text").tap();
    for (const phase of ["Cross", "F2L", "OLL"]) {
      const button = page.getByRole("button", { name: `Xong ${phase}` });
      await expect(button).toBeVisible();
      const box = (await button.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(48);
      const discard = (await page.getByRole("button", { name: "Bỏ mốc", exact: true }).boundingBox())!;
      expect(discard.height).toBeGreaterThanOrEqual(48);
      expect(box.x + box.width <= discard.x || discard.x + discard.width <= box.x ||
        box.y + box.height <= discard.y || discard.y + discard.height <= box.y).toBe(true);
      await page.waitForTimeout(150);
      await button.tap();
      // Check landscape while a solve is active; no overlap or accidental stop.
      if (phase === "Cross") await page.setViewportSize({ width: 844, height: 390 });
    }
    await expect(page.getByText("Xong PLL: dừng như thường")).toBeVisible();
    await page.waitForTimeout(150);
    await page.locator(".cfop-digits-text").tap();
    await expectOneMeasuredSolve(page);
  });
});
