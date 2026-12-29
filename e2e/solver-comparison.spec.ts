import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 320, height: 700 }, hasTouch: true, isMobile: true });

test("compare two real WASM CFOP solutions, keep the original and switch only on demand", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  test.setTimeout(180_000);
  await page.addInitScript(() => {
    localStorage.setItem("cfop-language", "vi");
    localStorage.setItem("cfop-app-solver-settings-v1", JSON.stringify({
      crossColor: "D", opening: "cross", lastLayer: "auto", openingDepth: 8, directNodeBudget: 5000,
    }));
  });
  const sample = "R U R' U' L2 D F2 U R2 B' L F'";
  await page.goto("/learn/solve?" + new URLSearchParams({ k: "cfop", s: sample }));
  const moves = page.getByTestId("follow-moves");
  await expect(moves).toBeVisible({ timeout: 120_000 });
  // Compare the semantic token list, not rendered whitespace/line wrapping.
  const moveTokens = async () => (await moves.getByRole("button").allTextContents()).map(token => token.trim());
  const initialMoves = await moveTokens();
  const next = page.getByRole("region", { name: "Làm theo" }).getByRole("button", { name: "Tiếp", exact: true });
  await next.tap();
  await expect(moves.locator('[aria-current="step"]')).toHaveCount(1);
  const originalStep = await moves.locator('[aria-current="step"]').innerText();

  const compare = page.getByRole("region", { name: "So sánh lời giải CFOP" });
  const find = compare.getByRole("button", { name: "Tìm thêm: XCROSS" });
  await expect(find).toBeVisible();
  expect((await find.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await find.tap();
  const followAlternative = compare.getByRole("button", { name: "Làm theo: Phương án khác" });
  await expect(followAlternative).toBeVisible({ timeout: 60_000 });
  await expect(compare.getByText("Yêu cầu XCROSS · đạt XCROSS")).toBeVisible();
  // Rank the two actual WASM candidates by the counts displayed in the cards,
  // not by a speed estimate or by which candidate is currently active.
  const originalCard = compare.locator("article").filter({ has: page.getByRole("heading", { name: "Phương án gốc", exact: true }) });
  const alternateCard = compare.locator("article").filter({ has: page.getByRole("heading", { name: "Phương án khác", exact: true }) });
  const [originalTurns, , originalRotations, originalThrough, originalAfter] = (await originalCard.locator("dd").allTextContents()).map(Number);
  const [alternateTurns, , alternateRotations, alternateThrough, alternateAfter] = (await alternateCard.locator("dd").allTextContents()).map(Number);
  for (const [card, total] of [[originalCard, originalTurns], [alternateCard, alternateTurns]] as const) {
    // Each verified candidate exposes the same physical phase milestone,
    // even though their achieved opening tiers differ.
    const through = Number(await card.getByText("Nước đến hết F2L", { exact: true }).locator("xpath=following-sibling::dd[1]").innerText());
    const after = Number(await card.getByText("Nước sau F2L", { exact: true }).locator("xpath=following-sibling::dd[1]").innerText());
    expect(through).toBeGreaterThan(0);
    expect(after).toBeGreaterThanOrEqual(0);
    expect(through + after).toBe(total);
  }
  const signed = (value: number) => value === 0 ? "0" : value > 0 ? `+${value}` : `−${Math.abs(value)}`;
  const delta = `So với phương án gốc: ${signed(alternateTurns! - originalTurns!)} nước · ${signed(alternateRotations! - originalRotations!)} lượt xoay cả khối · Đến hết F2L: ${signed(alternateThrough! - originalThrough!)} · sau F2L: ${signed(alternateAfter! - originalAfter!)}`;
  await expect(alternateCard.getByText(delta, { exact: true })).toBeVisible();
  await expect(originalCard.getByText(/So với phương án gốc:/)).toHaveCount(0);
  const difference = originalTurns! - alternateTurns! || originalRotations! - alternateRotations!;
  await expect(originalCard.getByText(`Hạng ${difference > 0 ? 2 : 1}/2`, { exact: true })).toBeVisible();
  await expect(alternateCard.getByText(`Hạng ${difference < 0 ? 2 : 1}/2`, { exact: true })).toBeVisible();
  expect((await followAlternative.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  // The existing comparison details expose both verified opening boundaries
  // and each named F2L target's written turns without switching playback.
  const summary = compare.getByText("Chi tiết loại nước", { exact: true });
  await summary.tap();
  const detail = compare.locator("details").filter({ has: page.getByText("Chi tiết loại nước", { exact: true }) });
  await expect(detail.getByText(/(?:Đã có cặp ở cuối phần mở đầu:|Chưa có cặp ở cuối phần mở đầu)/)).toHaveCount(2);
  await expect(detail.getByText(/^F2L (?:FR|FL|BR|BL): \d+ nước$/).first()).toBeVisible();
  await expect(detail.getByText(/Thứ tự trên là mục tiêu mỗi giai đoạn/)).toBeVisible();
  await expect(moves.locator('[aria-current="step"]')).toHaveText(originalStep);
  expect(await moveTokens()).toEqual(initialMoves);

  // Export both real WASM variants without changing the active one or its cursor.
  const copy = compare.getByRole("button", { name: "Sao chép bảng so sánh" });
  await expect(copy).toBeVisible();
  expect((await copy.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await copy.tap();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain("So sánh lời giải đã kiểm chứng");
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain("Phương án gốc");
  expect(copied).toContain("Phương án khác");
  expect(copied).toContain(`Nước: ${originalTurns} · Xoay cả khối: ${originalRotations}`);
  expect(copied).toContain(`Nước: ${alternateTurns} · Xoay cả khối: ${alternateRotations}`);
  expect(copied.match(/Toàn bộ \(/g)).toHaveLength(2);
  await expect(moves.locator('[aria-current="step"]')).toHaveText(originalStep);
  expect(await moveTokens()).toEqual(initialMoves);
  await expect(followAlternative).toHaveAttribute("aria-pressed", "false");

  await followAlternative.tap();
  await expect(followAlternative).toHaveAttribute("aria-pressed", "true");
  await expect(alternateCard.getByText(delta, { exact: true })).toBeVisible();
  await expect(compare.getByRole("button", { name: "Làm theo: Phương án gốc" })).toHaveAttribute("aria-pressed", "false");
  await expect(moves.locator('[aria-current="step"]')).toHaveCount(0);
  expect(await moveTokens()).not.toEqual(initialMoves);
  for (const viewport of [{ width: 320, height: 700 }, { width: 844, height: 390 }, { width: 820, height: 1180 }, { width: 1440, height: 900 }]) {
    await page.setViewportSize(viewport);
    await expect(async () => {
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(2);
      expect((await compare.boundingBox())!.width).toBeGreaterThan(0);
    }).toPass({ timeout: 10_000 });
  }
  await compare.getByRole("button", { name: "Làm theo: Phương án gốc" }).tap();
  await expect(compare.getByRole("button", { name: "Làm theo: Phương án gốc" })).toHaveAttribute("aria-pressed", "true");
  expect(await moveTokens()).toEqual(initialMoves);
  await expect(moves.locator('[aria-current="step"]')).toHaveCount(0);
});
