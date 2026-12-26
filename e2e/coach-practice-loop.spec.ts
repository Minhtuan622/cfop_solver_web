import { expect, test, type Page } from "@playwright/test";

async function seedBaseline(page: Page) {
  await page.addInitScript(() => {
    if (localStorage.getItem("cfop-solve-history-v1")) return;
    // Independent fixture establishes a F2L recommendation; new drill and
    // remeasurement records below are produced via the actual Timer.
    const createdAt = Date.now() - 86_400_000;
    const common = {
      createdAt, elapsedMs: 10_000, inspectionMs: 0, penalty: "none", input: "R U",
      inputKind: "scramble", moves: 0, solution: "", note: "", tags: [], eventId: "333", source: "manual",
      phaseSplits: [
        { phase: "Cross", markedAtMs: 1000, elapsedMs: 1000 },
        { phase: "F2L", markedAtMs: 8000, elapsedMs: 7000 },
        { phase: "OLL", markedAtMs: 9000, elapsedMs: 1000 },
        { phase: "PLL", markedAtMs: 10000, elapsedMs: 1000 },
      ],
    };
    localStorage.setItem("cfop-solve-history-v1", JSON.stringify(Array.from({ length: 5 }, (_, i) => ({ ...common, id: `baseline-${i}` }))));
    localStorage.setItem("cfop-timer-event", "222");
    localStorage.setItem("cfop-timer-inspection", "off");
    localStorage.setItem("cfop-timer-hold-ms", "0");
  });
}

const setupDialog = (page: Page) => page.getByRole("dialog", { name: "Thiết lập luyện từ Coach" });
const countHistory = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("cfop-solve-history-v1") ?? "[]").length as number);
const expectCount = (page: Page, count: number) => expect.poll(() => countHistory(page)).toBe(count);
const cycle = (page: Page) => page.getByRole("region", { name: "Vòng luyện có ghi nhận" });

async function keyboardSolve(page: Page, expectedCount: number, measured = false) {
  await expect(page.locator(".cfop-digits-text")).toBeVisible();
  await page.keyboard.press("Space");
  if (measured) {
    for (const phase of ["Cross", "F2L", "OLL"]) {
      await expect(page.getByRole("button", { name: `Xong ${phase}` })).toBeVisible();
      await page.waitForTimeout(120);
      await page.keyboard.press("KeyS");
    }
  }
  await page.waitForTimeout(150);
  await page.keyboard.press("Space");
  await expectCount(page, expectedCount);
}

test("vòng luyện Coach: bàn phím, 10 lượt case thực tế rồi 5 lượt đầy đủ có mốc, tách riêng lịch sử", async ({ page }) => {
  await seedBaseline(page);
  await page.goto("/coach");
  await page.getByRole("button", { name: "Bắt đầu luyện F2L" }).focus();
  await page.keyboard.press("Enter");
  await expect(setupDialog(page)).toBeVisible();
  await expectCount(page, 5);
  expect(await page.evaluate(() => localStorage.getItem("cfop-timer-event"))).toBe("222");
  await setupDialog(page).getByRole("button", { name: "Áp dụng thiết lập" }).click();
  await expect(page.getByTestId("practice-case")).toBeVisible();
  await expect(page).toHaveURL(/\/timer$/);
  for (let i = 0; i < 10; i += 1) {
    const caseName = await page.getByTestId("practice-case").textContent();
    await keyboardSolve(page, 6 + i);
    await expect(page.getByTestId("practice-case")).not.toHaveText(caseName ?? "");
    if (i === 2) {
      await page.reload();
      await expect(page.getByTestId("practice-case")).toBeVisible();
      await expect(setupDialog(page)).toHaveCount(0);
    }
  }
  const practice = await page.evaluate(() => JSON.parse(localStorage.getItem("cfop-solve-history-v1") ?? "[]").slice(0, 10) as { sessionId?: string; tags: string[]; eventId: string }[]);
  expect(practice).toHaveLength(10);
  expect(practice.every(entry => entry.sessionId?.startsWith("practice:") && entry.tags[0]?.startsWith("F2L-") && entry.eventId === "333")).toBe(true);
  await page.goto("/coach");
  await expect(cycle(page).getByText(/Case hợp lệ: 10\/10/)).toBeVisible();
  await cycle(page).getByRole("button", { name: "Bắt đầu đo lại" }).click();
  await expect(setupDialog(page)).toBeVisible();
  await setupDialog(page).getByRole("button", { name: "Áp dụng thiết lập" }).click();
  await expect(page.getByText(/Ghi mốc CFOP đang bật/)).toBeVisible();
  for (let i = 0; i < 5; i += 1) await keyboardSolve(page, 16 + i, true);
  const latest = await page.evaluate(() => JSON.parse(localStorage.getItem("cfop-solve-history-v1") ?? "[]").slice(0, 5) as { sessionId?: string; tags: string[]; phaseSplits: unknown[] }[]);
  expect(latest.every(entry => !entry.sessionId?.startsWith("practice:") && entry.tags.length === 0 && entry.phaseSplits.length === 4)).toBe(true);
  await page.goto("/coach");
  await expect(cycle(page).getByText(/Lượt 3×3 đầy đủ hợp lệ mới: 5\/5/)).toBeVisible();
  await expect(cycle(page).getByText(/F2L \(ghi mốc thủ công\): trước/)).toBeVisible();
  await expect(cycle(page).getByText(/không chứng minh bài luyện gây cải thiện/)).toBeVisible();
});

test.describe("Coach practice trên thiết bị cảm ứng", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test("hai chạm để vào bài luyện, hủy thiết lập an toàn, một lượt chưa đủ tiến độ", async ({ page }) => {
    await seedBaseline(page);
    await page.goto("/coach");
    const button = page.getByRole("button", { name: "Bắt đầu luyện F2L" });
    expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await button.tap();
    await expect(setupDialog(page)).toBeVisible();
    const cancel = setupDialog(page).getByRole("button", { name: "Giữ thiết lập hiện tại" });
    expect((await cancel.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await cancel.tap();
    await expect(setupDialog(page)).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem("cfop-timer-event"))).toBe("222");
    await page.goto("/coach");
    await expect(cycle(page).getByText(/Case hợp lệ: 0\/10/)).toBeVisible();
    await cycle(page).getByRole("button", { name: "Tiếp tục luyện F2L" }).tap();
    await setupDialog(page).getByRole("button", { name: "Áp dụng thiết lập" }).tap();
    await expect(page.getByTestId("practice-case")).toBeVisible();
    await page.locator(".cfop-digits-text").tap();
    await page.waitForTimeout(150);
    await page.locator(".cfop-digits-text").tap();
    await expectCount(page, 6);
    await page.goto("/coach");
    await expect(cycle(page).getByText(/Case hợp lệ: 1\/10/)).toBeVisible();
    await expect(cycle(page).getByRole("button", { name: "Bắt đầu đo lại" })).toHaveCount(0);
    for (const width of [390, 768]) {
      await page.setViewportSize({ width, height: 844 });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(2);
    }
  });
});
