import { expect, test } from "@playwright/test";

test("Rubik Coach hướng dẫn người mới ghi lượt giải, không suy diễn điểm yếu", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("cfop-timer-event", "222"));
  await page.goto("/coach");
  await expect(page.getByRole("heading", { name: "Rubik Coach" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Xây dữ liệu nền" })).toBeVisible();
  await expect(page.getByText(/Tổng thời gian giải không đủ để biết phần nào chậm/)).toBeVisible();
  await page.getByRole("button", { name: "Mở Bấm giờ" }).click();
  await expect(page).toHaveURL(/\/timer\?coach=baseline&request=/);
  const setup = page.getByRole("dialog", { name: "Thiết lập luyện từ Coach" });
  await expect(setup).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("cfop-timer-event"))).toBe("222");
  await setup.getByRole("button", { name: "Áp dụng thiết lập" }).click();
  await expect(page).toHaveURL(/\/timer$/);
  await expect(setup).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem("cfop-timer-event"))).toBe("333");
  expect(await page.evaluate(() => localStorage.getItem("cfop-timer-practice"))).toBe("standard");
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

test("Coach tách nguồn đo đủ mẫu và ghi rõ gợi ý chung vẫn dùng dữ liệu gộp", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    const now = Date.now();
    const common = {
      elapsedMs: 10_000, inspectionMs: 5000, input: "R U R' U'", inputKind: "scramble",
      moves: 4, penalty: "none", eventId: "333", solution: "U R U' R'", note: "", tags: [],
    };
    function sample(id: string, source: string | undefined, durations: number[]) {
      return {
        ...common, id, source, createdAt: now - 60_000,
        phaseSplits: ["Cross", "F2L", "OLL", "PLL"].map((phase, index) => ({
          phase, elapsedMs: durations[index], markedAtMs: durations.slice(0, index + 1).reduce((s, value) => s + value, 0),
        })),
      };
    }
    const manual = Array.from({ length: 5 }, (_, index) => sample(`manual-${index}`, "manual", [1000, 7000, 1000, 1000]));
    const smart = Array.from({ length: 5 }, (_, index) => sample(`smart-${index}`, "smartcube", [4000, 3000, 1000, 2000]));
    localStorage.setItem("cfop-solve-history-v1", JSON.stringify([
      ...manual, ...smart, sample("legacy-source", undefined, [1000, 7000, 1000, 1000]),
      sample("ble-source", "bluetooth", [4000, 3000, 1000, 2000]),
      { ...manual[0], id: "practice", sessionId: "practice:f2l" },
      { ...smart[0], id: "video", source: "video" },
      { ...smart[0], id: "penalty", penalty: "+2" },
    ]));
  });
  await page.goto("/coach");
  await expect(page.getByText(/Nguồn mẫu đủ mốc: thủ công 5 · Smart Cube 5 · Bluetooth hoặc không rõ 2/)).toBeVisible();
  await expect(page.getByText(/Tổng quan và gợi ý giai đoạn dùng tất cả mẫu đủ mốc/)).toBeVisible();
  await expect(page.getByText(/ghi mốc thủ công · 5 mẫu: Cross 00:01.00.*F2L 00:07.00/)).toBeVisible();
  await expect(page.getByText(/Smart Cube · 5 mẫu: Cross 00:04.00.*F2L 00:03.00/)).toBeVisible();
  await expect(page.getByRole("heading", { name: "Gợi ý tập trung: Cross" })).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(2);
});
