import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

test("History links directly to an exact local timed solve on mobile, leaving history and standalone draft unchanged", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    if (localStorage.getItem("cfop-solve-history-v1")) return;
    const solve = { createdAt: Date.now(), inputKind: "scramble", inspectionMs: 0, penalty: "none", solution: "", moves: 0, note: "", tags: [], phaseSplits: [], eventId: "333", source: "manual" };
    localStorage.setItem("cfop-solve-history-v1", JSON.stringify([
      { ...solve, id: "other", elapsedMs: 20_000, input: "F R" },
      { ...solve, id: "target", elapsedMs: 12_340, input: "R U" },
    ]));
    localStorage.setItem("cfop-video-draft-v1", JSON.stringify({ version: 1, session: { scramble: "F", inspection: "", startMs: null, endMs: null, moves: [] } }));
  });
  await page.goto("/history");
  const historyBefore = await page.evaluate(() => localStorage.getItem("cfop-solve-history-v1"));
  const draftBefore = await page.evaluate(() => localStorage.getItem("cfop-video-draft-v1"));
  await page.getByRole("region", { name: /Danh sách lượt giải/ }).getByRole("button", { name: /12\.34/ }).click();
  const preview = page.locator('[data-testid="history-video-preview"]:visible');
  await expect(preview).toBeVisible();
  await expect(preview).toHaveAttribute("href", "/video#solve=target");
  await preview.click();
  await expect(page).toHaveURL(/\/video#solve=target$/);
  await expect(page.getByTestId("known-video-preview")).toBeVisible();
  await expect(page.getByTestId("known-video-scramble")).toHaveText("R U");
  await expect(page.getByText("00:12.34", { exact: true })).toBeVisible();
  await expect(page.getByText(/Chỉ là bản xem thử chưa xác minh/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Lưu vào lịch sử" })).toHaveCount(0);
  const fixture = path.join(path.dirname(fileURLToPath(import.meta.url)), "fixtures", "video-analysis", "tiny-solve.webm");
  await page.getByTestId("known-video-file").setInputFiles(fixture);
  await expect(page.getByTestId("known-video-read")).toBeDisabled();
  await page.getByRole("button", { name: "Trắng trên, xanh lá trước" }).click();
  await expect(page.getByTestId("known-video-read")).toBeEnabled();
  await expect(page.getByTestId("known-video-cube-net")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  await page.getByRole("link", { name: "Về Kết quả" }).click();
  await expect(page).toHaveURL(/\/history$/);
  expect(await page.evaluate(() => localStorage.getItem("cfop-solve-history-v1"))).toBe(historyBefore);
  expect(await page.evaluate(() => localStorage.getItem("cfop-video-draft-v1"))).toBe(draftBefore);
});
