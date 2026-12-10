import { expect, test } from "@playwright/test";

test("Học thêm gom Last Layer, 3-Style BLD, CFOP, Roux vào nhóm 3×3×3", async ({ page }) => {
  await page.goto("/learn/review?lane=cfop");

  const groups = page.getByRole("group", { name: "Loại khối" });
  const types = page.getByRole("group", { name: "Loại luyện tập" });

  await expect(groups.getByRole("button", { name: /^3×3×3/ }).first()).toHaveAttribute("aria-pressed", "true");
  for (const name of ["Tầng cuối", "3-Style BLD", "CFOP", "Roux"]) {
    await expect(types.getByRole("button", { name, exact: true })).toBeVisible();
  }
  await expect(types.getByRole("button", { name: "CFOP", exact: true })).toHaveAttribute("aria-pressed", "true");

  await types.getByRole("button", { name: "Roux", exact: true }).click();
  await expect(types.getByRole("button", { name: "Roux", exact: true })).toHaveAttribute("aria-pressed", "true");

  await groups.getByRole("button", { name: /^FTO/ }).first().click();
  await expect(groups.getByRole("button", { name: /^FTO/ }).first()).toHaveAttribute("aria-pressed", "true");
  await expect(types.getByRole("button", { name: "FTO 2-Look", exact: true })).toBeVisible();

  await groups.getByRole("button", { name: /^2×2/ }).first().click();
  await expect(groups.getByRole("button", { name: /^2×2/ }).first()).toHaveAttribute("aria-pressed", "true");
  await expect(types.getByRole("button", { name: "CLL · PBL · EG", exact: true })).toHaveAttribute("aria-pressed", "true");

  await groups.getByRole("button", { name: /^5×5/ }).first().click();
  await expect(groups.getByRole("button", { name: /^5×5/ }).first()).toHaveAttribute("aria-pressed", "true");
  await expect(types.getByRole("button", { name: "5×5 L2E", exact: true })).toHaveAttribute("aria-pressed", "true");

  await groups.getByRole("button", { name: /^3×3×3/ }).first().click();
  await expect(types.getByRole("button", { name: "Tầng cuối", exact: true })).toHaveAttribute("aria-pressed", "true");
});
