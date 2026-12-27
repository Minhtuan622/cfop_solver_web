import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 320, height: 700 }, hasTouch: true, isMobile: true });

test("explicitly verifies a real WASM sequence without x/y/z while preserving the selected playback", async ({ page }) => {
  test.setTimeout(180_000);
  await page.addInitScript(() => {
    localStorage.setItem("cfop-language", "vi");
    localStorage.setItem("cfop-app-solver-settings-v1", JSON.stringify({
      crossColor: "U", opening: "cross", lastLayer: "auto", openingDepth: 8, directNodeBudget: 5000,
    }));
  });
  // Regression fixture: the current WASM U-cross solution contains actual x/y/z tokens.
  const sample = "R U R' U' L2 D F2 U R2 B' L F'";
  await page.goto("/learn/solve?" + new URLSearchParams({ k: "cfop", s: sample }));
  const moves = page.getByTestId("follow-moves");
  await expect(moves).toBeVisible({ timeout: 120_000 });
  await page.getByRole("region", { name: "Làm theo" }).getByRole("button", { name: "Tiếp", exact: true }).tap();
  await expect(moves.locator('[aria-current="step"]')).toHaveCount(1);
  const step = await moves.locator('[aria-current="step"]').innerText();

  const rotation = page.getByRole("region", { name: "Viết lại ký hiệu bỏ xoay cả khối" });
  const check = rotation.getByRole("button", { name: "Kiểm tra và bỏ ký hiệu x/y/z" });
  const output = page.getByTestId("rotation-free-notation");
  await expect(check).toBeVisible();
  expect((await check.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await expect(output).toHaveCount(0);
  await check.tap();
  await expect(output).toBeVisible();
  await expect(output.getByRole("status")).toContainText("giải xong cùng khối");
  const tokens = (await page.getByTestId("rotation-free-moves").innerText()).split(/\s+/).filter(Boolean);
  expect(tokens.length).toBeGreaterThan(0);
  expect(tokens.every(move => !/^[xyz](2|')?$/.test(move))).toBe(true);
  await expect(output.getByText(/→ 0/)).toBeVisible();
  await expect(moves.locator('[aria-current="step"]')).toHaveText(step);
  expect(new URL(page.url()).searchParams.get("s")).toBe(sample);

  for (const viewport of [{ width: 320, height: 700 }, { width: 844, height: 390 }, { width: 820, height: 1180 }, { width: 1440, height: 900 }]) {
    await page.setViewportSize(viewport);
    await expect(async () => {
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(2);
      expect((await output.boundingBox())!.width).toBeGreaterThan(0);
    }).toPass({ timeout: 10_000 });
  }
});
