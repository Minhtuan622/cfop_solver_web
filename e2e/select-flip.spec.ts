import { expect, test } from "@playwright/test";

test("dropdown tự vẽ lật lên khi mở gần đáy khung nhìn", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.route(
    "**/api/trpc/cfopAccount.me**",
    (route) =>
      route.fulfill({
        contentType: "application/json",
        body: JSON.stringify([{ result: { data: { json: null } } }]),
      }),
  );

  await page.goto("/timer");
  const trigger = page.getByLabel("Loại khối");
  await expect(trigger).toBeVisible();
  await expect(trigger).toHaveText(/3×3×3/, { timeout: 45_000 });

  // Thu khung nhìn để nút nằm sát đáy: phía dưới hết chỗ, phía trên còn chỗ.
  const placed = await trigger.boundingBox();
  expect(placed).not.toBeNull();
  const height = Math.round(placed!.y + placed!.height + 40);
  await page.setViewportSize({ width: 1280, height });
  await trigger.click();

  const listbox = page.getByRole("listbox");
  await expect(listbox).toBeVisible();

  const list = await listbox.boundingBox();
  const button = await trigger.boundingBox();
  expect(list).not.toBeNull();
  expect(button).not.toBeNull();
  expect(list!.y).toBeLessThan(button!.y);
  expect(list!.y).toBeGreaterThanOrEqual(0);
  expect(list!.y + list!.height).toBeLessThanOrEqual(height + 1);
});
