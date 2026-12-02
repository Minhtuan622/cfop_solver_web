import { expect, test } from "@playwright/test";

test("phương pháp cơ bản giải scramble theo giai đoạn", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(String(error).slice(0, 200)));
  await page.route("**/api/trpc/cfopAccount.me**", route =>
    route.fulfill({ contentType: "application/json", body: JSON.stringify([{ result: { data: { json: null } } }]) })
  );
  await page.goto("/learn/solve");
  await page.getByRole("button", { name: /Cơ bản \(từng layer\)/ }).click();
  await page.getByRole("button", { name: "Tiếp tục" }).click();
  await page.getByRole("button", { name: "Ký hiệu scramble" }).click();
  await page.locator("#home-scramble").fill("R U R' U' F2 L D2 B' R2 U L' F");
  await page.getByRole("button", { name: /Giải khối của tôi/ }).click();
  await expect(page.getByTestId("follow-moves")).toBeVisible({ timeout: 120_000 });
  await page.getByText("Xem cả lời giải").click();
  const solution = page.getByTestId("full-solution");
  for (const phase of [/Daisy/, /Cross \(layer 1\)/, /Corners \(layer 1\)/, /Middle layer/, /Permute edges/])
    await expect(solution.getByText(phase).first()).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
  expect(errors).toEqual([]);
});
