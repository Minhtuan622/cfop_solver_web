import { expect, test } from "@playwright/test";

test("Học thêm gom Last Layer, 3-Style BLD, CFOP, Roux vào nhóm 3×3×3", async ({ page }) => {
  await page.goto("/learn/review?lane=cfop");

  const groups = page.getByRole("group", { name: "Môn luyện tập" });
  const types = page.getByRole("group", { name: "Loại luyện tập" });

  await expect(groups.getByRole("button", { name: /^3×3×3/ })).toHaveAttribute("aria-pressed", "true");
  for (const name of ["Last Layer", "3-Style BLD", "CFOP", "Roux"]) {
    await expect(types.getByRole("button", { name, exact: true })).toBeVisible();
  }
  await expect(types.getByRole("button", { name: "CFOP", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(groups.getByRole("button", { name: /^CFOP/ })).toHaveCount(0);

  await types.getByRole("button", { name: "Roux", exact: true }).click();
  await expect(types.getByRole("button", { name: "Roux", exact: true })).toHaveAttribute("aria-pressed", "true");

  await groups.getByRole("button", { name: /^FTO/ }).click();
  await expect(groups.getByRole("button", { name: /^FTO/ })).toHaveAttribute("aria-pressed", "true");
  await expect(types.getByRole("button", { name: "FTO 2-Look", exact: true })).toBeVisible();

  await groups.getByRole("button", { name: /^2×2/ }).click();
  await expect(groups.getByRole("button", { name: /^2×2/ })).toHaveAttribute("aria-pressed", "true");
  await expect(types.getByRole("button", { name: "CLL · PBL · EG", exact: true })).toHaveAttribute("aria-pressed", "true");

  await groups.getByRole("button", { name: /^5×5/ }).click();
  await expect(groups.getByRole("button", { name: /^5×5/ })).toHaveAttribute("aria-pressed", "true");
  await expect(groups.getByRole("button", { name: /L2E/ })).toHaveCount(0);
  await expect(types.getByRole("button", { name: "5×5 L2E", exact: true })).toHaveAttribute("aria-pressed", "true");

  await groups.getByRole("button", { name: /^3×3×3/ }).click();
  await expect(types.getByRole("button", { name: "Last Layer", exact: true })).toHaveAttribute("aria-pressed", "true");
});
