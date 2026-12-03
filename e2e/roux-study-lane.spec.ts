import { expect, test } from "@playwright/test";

test("lane Roux: mở, thấy 42 trường hợp CMLL, chọn bộ LSE", async ({ page }) => {
  await page.goto("/learn/review?lane=roux");
  await expect(page.getByRole("button", { name: /^Roux(\s|$)/ })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText(/42 trường hợp CMLL/).first()).toBeVisible();
  await page.getByRole("button", { name: /^LSE/ }).click();
  await expect(page.getByText(/công thức LSE/).first()).toBeVisible();

  await page.getByRole("button", { name: /^CMLL/ }).click();
  await page.getByText("Danh mục Roux").click();
  await page.getByText("Pi", { exact: true }).first().click();
  await expect(page.locator('svg[role="img"][aria-label^="CMLL-Pi"]').first()).toBeVisible({ timeout: 30_000 });
});

test("trang Giải: Roux là một phương pháp ở màn chọn và giải theo giai đoạn FB, SB, CMLL, LSE", async ({ page }) => {
  await page.route("**/api/trpc/cfopAccount.me**", route =>
    route.fulfill({ contentType: "application/json", body: JSON.stringify([{ result: { data: { json: null } } }]) })
  );
  await page.goto("/learn/solve");
  await page.getByRole("button", { name: /^Roux/ }).click();
  await page.getByRole("button", { name: "Tiếp tục" }).click();
  await page.getByRole("button", { name: "Ký hiệu scramble" }).click();
  await page.locator("#home-scramble").fill("R U R' F2 D L B' U2 R F' D2 L' U");
  await page.getByRole("button", { name: /Giải khối của tôi/ }).click();

  // Thẻ Làm theo chia lời giải theo giai đoạn của Roux, giống cách CFOP chia Cross, F2L, OLL, PLL.
  await expect(page.getByTestId("follow-moves")).toBeVisible({ timeout: 120_000 });
  await expect(page.getByText(/^Bước 1 \/ \d+ · \d+ nước$/)).toBeVisible();
  await page.getByText("Xem cả lời giải").click();
  const solution = page.getByTestId("full-solution");
  for (const phase of [/First Block \(FB\)/, /Second Block \(SB\)/, /CMLL/, /LSE/])
    await expect(solution.getByText(phase).first()).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
});
