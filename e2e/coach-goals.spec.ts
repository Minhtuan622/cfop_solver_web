import { expect, test, type Page } from "@playwright/test";

const goalCard = (page: Page) => page.getByRole("heading", { name: "Mục tiêu luyện tuần" }).locator("xpath=ancestor::section[1]");

async function seedGoalHistory(page: Page, smallSample: boolean) {
  await page.addInitScript(({ smallSample }) => {
    const now = Date.now();
    const day = 24 * 60 * 60 * 1000;
    const common = {
      createdAt: now - day, elapsedMs: 15_000, inspectionMs: 0,
      penalty: "none", input: "R U", inputKind: "scramble", moves: 0, solution: "",
      note: "", tags: [], phaseSplits: [], eventId: "333", source: "manual",
    };
    const entries = smallSample
      ? [
          { ...common, id: "one" },
          { ...common, id: "practice", sessionId: "practice:oll" },
          { ...common, id: "video", source: "video" },
          { ...common, id: "oh", eventId: "333oh" },
        ]
      : [
          ...Array.from({ length: 8 }, (_, index) => ({ ...common, id: `under-${index}` })),
          { ...common, id: "exact", elapsedMs: 18_000, penalty: "+2" },
          { ...common, id: "dnf", penalty: "DNF" },
          ...Array.from({ length: 10 }, (_, index) => ({ ...common, id: `prior-${index}`, createdAt: now - 8 * day, elapsedMs: index < 3 ? 15_000 : 25_000 })),
        ];
    localStorage.setItem("cfop-solve-history-v1", JSON.stringify(entries));
  }, { smallSample });
}

test("mục tiêu tuần: chọn bằng bàn phím, tính +2/DNF đúng và giữ lựa chọn khi tải lại", async ({ page }) => {
  await seedGoalHistory(page, false);
  await page.goto("/coach");
  const card = goalCard(page);
  await expect(card.getByRole("button", { name: "Không đặt" })).toHaveAttribute("aria-pressed", "true");
  await card.getByRole("button", { name: "Sub-20" }).focus();
  await page.keyboard.press("Enter");
  await expect(card.getByRole("button", { name: "Sub-20" })).toHaveAttribute("aria-pressed", "true");
  await expect(card.getByText("8/10 lượt đạt Sub-20")).toBeVisible();
  await expect(card.getByText("Đạt mục tiêu luyện tuần theo tiêu chí bên dưới.")).toBeVisible();
  await expect(card.getByText(/7 ngày liền trước: 3\/10 lượt dưới mốc/)).toBeVisible();
  await page.reload();
  await expect(card.getByRole("button", { name: "Sub-20" })).toHaveAttribute("aria-pressed", "true");
  await card.getByRole("button", { name: "Sub-15" }).focus();
  await page.keyboard.press("Space");
  await expect(card.getByText("0/10 lượt đạt Sub-15")).toBeVisible();
  await expect(card.getByText("Chưa đạt mục tiêu luyện tuần.")).toBeVisible();
});

test.describe("mục tiêu Coach trên điện thoại và tablet", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test("chọn một chạm, không suy diễn đạt mục tiêu từ mẫu đơn lẻ, không tràn ngang", async ({ page }) => {
    await seedGoalHistory(page, true);
    await page.goto("/coach");
    const card = goalCard(page);
    const target = card.getByRole("button", { name: "Sub-20" });
    await expect(target).toBeVisible();
    expect((await target.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await target.tap();
    await expect(card.getByText("1/1 lượt đạt Sub-20")).toBeVisible();
    await expect(card.getByText("Cần thêm 9 lượt để đánh giá mục tiêu tuần.")).toBeVisible();
    await expect(card.getByRole("progressbar")).toHaveCount(0);
    await expect(card.getByText("Đạt mục tiêu luyện tuần theo tiêu chí bên dưới.")).toHaveCount(0);
    for (const width of [390, 768]) {
      await page.setViewportSize({ width, height: 844 });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(2);
      const box = (await target.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(width + 1);
    }
  });
});
