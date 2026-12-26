import { expect, test } from "@playwright/test";
import { pickView } from "./helpers/pickView";

test.use({ viewport: { width: 320, height: 700 }, hasTouch: true, isMobile: true });

test("Follow keeps the cube beside the wider guide in short landscape and offers direct phase selection", async ({ page }) => {
  test.setTimeout(180_000);
  await page.addInitScript(() => {
    localStorage.setItem("cfop-app-solver-settings-v1", JSON.stringify({
      crossColor: "D", opening: "cross", lastLayer: "oll_pll",
    }));
  });
  await page.goto("/learn/solve");
  await page.getByRole("button", { name: /^CFOP/ }).click();
  await pickView(page, "Ký hiệu scramble");
  await page.locator("#home-scramble").fill("R U R' U' L2 D F2 U R2 B' L F'");
  await page.getByRole("button", { name: /Giải khối của tôi/ }).click();
  await expect(page.getByTestId("follow-moves")).toBeVisible({ timeout: 120_000 });
  const stage = page.locator("[data-follow-stage]");
  const guide = page.locator("[data-follow-guide]");
  const preview = page.locator("[data-solution-stage]");
  const picker = page.getByRole("combobox", { name: "Chọn bước lời giải" });
  const noOverflow = async () => expect(await page.evaluate(() =>
    document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )).toBeLessThanOrEqual(2);
  const stacked = async () => {
    const a = (await stage.boundingBox())!;
    const b = (await guide.boundingBox())!;
    expect(Math.abs(a.x - b.x)).toBeLessThanOrEqual(2);
    expect(b.y).toBeGreaterThanOrEqual(a.y + a.height - 2);
  };

  await stacked();
  await noOverflow();
  await picker.tap();
  const options = page.getByRole("option");
  await expect(options).toHaveCount(7);
  for (const phase of ["Cross", "F2L 1", "F2L 2", "F2L 3", "F2L 4", "OLL", "PLL"]) {
    await expect(page.getByRole("option", { name: phase, exact: true })).toHaveCount(1);
  }
  await page.getByRole("option", { name: "PLL", exact: true }).tap();
  await expect(picker).toHaveText("PLL");

  await page.setViewportSize({ width: 844, height: 390 });
  await expect.poll(async () => {
    const a = (await stage.boundingBox())!;
    const b = (await guide.boundingBox())!;
    return a.x + a.width <= b.x + 2 && b.width > a.width;
  }).toBe(true);
  await expect.poll(async () => (await preview.boundingBox())?.height).toBeLessThan(200);
  await noOverflow();
  const next = guide.getByRole("button", { name: "Tiếp", exact: true });
  await next.scrollIntoViewIfNeeded();
  const cube = (await preview.boundingBox())!;
  expect(cube.y).toBeLessThan(390);
  expect(cube.y + cube.height).toBeGreaterThan(0);
  expect((await next.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  const moves = page.getByTestId("follow-moves");
  await expect(moves.locator("li").nth(0).getByRole("button")).toHaveAttribute("aria-current", "step");
  await next.tap();
  await expect(moves.locator("li").nth(1).getByRole("button")).toHaveAttribute("aria-current", "step");

  await page.setViewportSize({ width: 820, height: 1180 });
  await expect.poll(async () => (await preview.boundingBox())?.height).toBeGreaterThan(300);
  await stacked();
  await noOverflow();
  await expect(picker).toHaveText("PLL");
  await page.getByText("Xem cả lời giải", { exact: true }).tap();
  await expect(guide.getByRole("button", { name: /^7 PLL$/ })).toBeVisible();
});
