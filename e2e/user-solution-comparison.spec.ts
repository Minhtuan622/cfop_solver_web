import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 320, height: 700 }, hasTouch: true, isMobile: true });

test("verifies a user solution from the held initial cube, rejects invalid inputs and leaves playback intact", async ({ page }) => {
  test.setTimeout(180_000);
  await page.addInitScript(() => {
    localStorage.setItem("cfop-language", "vi");
    localStorage.setItem("cfop-app-solver-settings-v1", JSON.stringify({ crossColor: "D", opening: "cross" }));
  });
  // WCA scramble R maps to L in the studio's D-cross held frame.
  await page.goto("/learn/solve?k=cfop&s=R");
  const moves = page.getByTestId("follow-moves");
  await expect(moves).toBeVisible({ timeout: 120_000 });
  const next = page.getByRole("region", { name: "Làm theo" }).getByRole("button", { name: "Tiếp", exact: true });
  await next.tap();
  await expect(moves.locator('[aria-current="step"]')).toHaveCount(1);
  const playingStep = await moves.locator('[aria-current="step"]').innerText();

  const compare = page.getByRole("region", { name: "So sánh lời giải của bạn", exact: true });
  const rotation = page.getByRole("region", { name: "Viết lại ký hiệu bỏ xoay cả khối", exact: true });
  await expect(compare).toHaveCount(1);
  await expect(rotation).toHaveCount(1);
  const open = compare.getByRole("button", { name: "Nhập lời giải của bạn" });
  expect((await open.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await open.tap();
  const field = compare.getByRole("textbox", { name: "Chuỗi nước giải hoàn chỉnh" });
  const verify = compare.getByRole("button", { name: "Kiểm tra và so sánh" });
  const metrics = page.getByTestId("user-solution-metrics");
  expect((await verify.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await field.fill("L' Q");
  await verify.tap();
  await expect(compare.getByRole("alert")).toContainText("không hợp lệ");
  await expect(metrics).toHaveCount(0);
  await field.fill("R");
  await verify.tap();
  await expect(compare.getByRole("alert")).toContainText("chưa giải xong");
  await expect(metrics).toHaveCount(0);

  await field.fill("Rw r' M M' x x' L'");
  await expect(metrics).toHaveCount(0);
  await verify.tap();
  await expect(metrics).toBeVisible();
  await expect(metrics.getByRole("table")).toHaveCSS("table-layout", "fixed");
  await expect(metrics.getByRole("status")).toContainText("giải xong cùng khối");
  await expect(metrics.getByRole("row", { name: /Nước xoay/ }).getByRole("cell").last()).toHaveText("5");
  await expect(metrics.getByRole("row", { name: /Xoay cả khối/ }).getByRole("cell").last()).toHaveText("2");
  await expect(moves.locator('[aria-current="step"]')).toHaveText(playingStep);
  for (const viewport of [{ width: 320, height: 700 }, { width: 844, height: 390 }, { width: 820, height: 1180 }, { width: 1440, height: 900 }]) {
    await page.setViewportSize(viewport);
    await expect(compare).toHaveCount(1);
    await expect(rotation).toHaveCount(1);
    await expect(async () => {
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(2);
      expect((await metrics.boundingBox())!.width).toBeGreaterThan(0);
    }).toPass({ timeout: 10_000 });
  }
});
