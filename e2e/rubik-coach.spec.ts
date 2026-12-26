import { expect, test } from "@playwright/test";

test("Rubik Coach hướng dẫn người mới ghi lượt giải, không suy diễn điểm yếu", async ({ page }) => {
  await page.goto("/coach");
  await expect(page.getByRole("heading", { name: "Rubik Coach" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Xây dữ liệu nền" })).toBeVisible();
  await expect(page.getByText(/Tổng thời gian giải không đủ để biết phần nào chậm/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Mở Bấm giờ" })).toHaveAttribute("href", "/timer");
  await page.getByRole("link", { name: "Mở Bấm giờ" }).click();
  await expect(page).toHaveURL(/\/timer(?:[/?#]|$)/);
});

test("Coach chọn F2L sau đủ mẫu, loại lượt luyện/video/DNF khỏi dữ liệu phase; không tràn trên mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    const now = Date.now();
    const phaseSplits = [
      { phase: "Cross", markedAtMs: 2_000, elapsedMs: 2_000 },
      { phase: "F2L", markedAtMs: 16_000, elapsedMs: 14_000 },
      { phase: "OLL", markedAtMs: 18_000, elapsedMs: 2_000 },
      { phase: "PLL", markedAtMs: 20_000, elapsedMs: 2_000 },
    ];
    const common = {
      elapsedMs: 20_000,
      inspectionMs: 5_000,
      input: "R U R' U'",
      inputKind: "scramble",
      moves: 4,
      penalty: "none",
      eventId: "333",
      source: "smartcube",
      solution: "U R U' R'",
      note: "",
      tags: [],
      phaseSplits,
    };
    const measured = Array.from({ length: 5 }, (_, index) => ({
      ...common, id: `coach-${index}`, createdAt: now - (index + 1) * 60_000,
    }));
    localStorage.setItem("cfop-solve-history-v1", JSON.stringify([
      ...measured,
      { ...common, id: "plus-two", createdAt: now - 360_000, penalty: "+2" },
      { ...common, id: "dnf", createdAt: now - 370_000, penalty: "DNF" },
      { ...common, id: "drill", createdAt: now - 380_000, sessionId: "practice:oll" },
      { ...common, id: "video", createdAt: now - 390_000, source: "video" },
    ]));
  });
  await page.goto("/coach");
  await expect(page.getByRole("heading", { name: "Rubik Coach" })).toBeVisible();
  await expect(page.getByText("6 lượt hợp lệ", { exact: true }).first()).toBeVisible();
  await expect(page.getByText(/5\/6 lượt hợp lệ có đủ 4 mốc/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Gợi ý tập trung: F2L" })).toBeVisible();
  await expect(page.getByText(/F2L chiếm 70\s*%/)).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(2);
});
