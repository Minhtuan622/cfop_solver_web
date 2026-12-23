import { expect, test } from "@playwright/test";

test("kéo trên miếng dán thì xoay tầng, kéo ngoài khối thì không", async ({ page }) => {
  await page.goto("/play");

  const stage = page.locator(".interactive-cube-stage").first();
  await expect(stage.locator("canvas")).toBeVisible({ timeout: 90_000 });
  await stage.scrollIntoViewIfNeeded();
  const box = (await stage.boundingBox())!;

  const drag = async (x: number, y: number, dx: number, dy: number) => {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 8 });
    await page.mouse.up();
  };

  await drag(box.x + box.width / 2, box.y + box.height / 2, 80, 0);
  await expect(page.getByText(/^1 nước/)).toBeVisible();

  await drag(box.x + 16, box.y + 16, 80, 0);
  await page.waitForTimeout(400);
  await expect(page.getByText(/^1 nước/)).toBeVisible();
});
