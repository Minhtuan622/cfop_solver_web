import { expect, test } from "@playwright/test";

async function anonymous(page: import("@playwright/test").Page) {
  await page.route("**/api/trpc/cfopAccount.me**", route =>
    route.fulfill({ contentType: "application/json", body: JSON.stringify([{ result: { data: { json: null } } }]) })
  );
}

test("2×2 cơ bản: link mẫu tự giải theo ba giai đoạn", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(String(error).slice(0, 200)));
  await anonymous(page);
  await page.goto(`/learn/solve?k=222lbl&s=${encodeURIComponent("R U2 R' F2 U R U' R2 F U2")}`);
  const solution = page.getByRole("region", { name: "Lời giải" });
  await expect(solution).toBeVisible({ timeout: 120_000 });
  for (const phase of [/Layer 1 \(bốn góc\)/, /Orient góc \(layer cuối\)/, /Permute góc \(layer cuối\)/])
    await expect(solution.getByRole("heading", { name: phase })).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("4×4 Reduction: link mẫu tự giải theo tâm, cạnh rồi như 3×3", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(String(error).slice(0, 200)));
  await anonymous(page);
  await page.goto(`/learn/solve?k=444red&s=${encodeURIComponent("R U R' F2 Rw U2 Fw' D L2 Uw B' Rw2 U F'")}`);
  const solution = page.getByRole("region", { name: "Lời giải" });
  await expect(solution).toBeVisible({ timeout: 120_000 });
  for (const phase of [/^Ghép tâm/, /^Ghép cạnh/, /^Hoa cúc/, /^Góc \(layer 1\)/])
    await expect(solution.getByRole("heading", { name: phase })).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("lộ trình: chuyển giữa 3×3, 2×2 và 4×4", async ({ page }) => {
  await anonymous(page);
  await page.goto("/learn");
  await expect(page.getByRole("heading", { name: "Học giải Rubik 3×3 từ con số 0" })).toBeVisible();
  await page.getByRole("button", { name: "2×2" }).click();
  await expect(page.getByRole("heading", { name: "Học giải Rubik 2×2 từ con số 0" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Phương pháp cơ bản" })).toBeVisible();
  await page.getByRole("button", { name: /Layer 1: bốn góc/ }).click();
  await expect(page.getByText("Chạy R U R' U' lặp lại", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "4×4" }).click();
  await expect(page.getByRole("heading", { name: "Học giải Rubik 4×4 từ con số 0" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Phương pháp Reduction" })).toBeVisible();
  // Lựa chọn được nhớ khi quay lại.
  await page.reload();
  await expect(page.getByRole("heading", { name: "Học giải Rubik 4×4 từ con số 0" })).toBeVisible();
});
