import { expect, test } from "@playwright/test";

test.use({ hasTouch: true, isMobile: true });

for (const viewport of [{ width: 767, height: 360 }, { width: 768, height: 360 }]) {
  test(`màn ngang thấp ${viewport.width}x${viewport.height}: khối và bàn nút cùng dùng được`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/play");
    const stage = page.locator(".interactive-cube-stage").first();
    await expect(stage.locator("canvas")).toBeVisible({ timeout: 90_000 });
    const pad = page.getByRole("group", { name: "Bàn nút xoay" });
    await expect(pad).toBeVisible();
    await expect(async () => {
      const cube = (await stage.boundingBox())!;
      const keys = (await pad.boundingBox())!;
      const tabTop = await page.evaluate(
        () => document.querySelector("[data-bottom-tabbar]")?.getBoundingClientRect().top ?? window.innerHeight
      );
      expect(cube.y + cube.height).toBeLessThanOrEqual(tabTop + 1);
      expect(keys.x).toBeGreaterThanOrEqual(cube.x + cube.width - 1);
    }).toPass({ timeout: 10_000 });
  });
}

test("280×653: các nút xoay không chồng lên nhau", async ({ page }) => {
  await page.setViewportSize({ width: 280, height: 653 });
  await page.goto("/play");
  const buttons = page.getByRole("group", { name: "Bàn nút xoay" }).getByRole("button");
  await expect(buttons.first()).toBeVisible({ timeout: 90_000 });
  const boxes = await buttons.evaluateAll(list => list.map(item => item.getBoundingClientRect().toJSON() as DOMRect));
  for (let i = 0; i < boxes.length; i += 1) {
    for (let j = i + 1; j < boxes.length; j += 1) {
      const a = boxes[i]!;
      const b = boxes[j]!;
      const overlaps = a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
      expect(overlaps, `nút ${i} và ${j}`).toBe(false);
    }
  }
});
