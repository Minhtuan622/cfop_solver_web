import { expect, test } from "@playwright/test";

test("bộ giải không gọi CDN ngoài và vẫn giải được khi offline", async ({
  page,
  context,
}) => {
  const cdnRequests: string[] = [];
  const solverWasm: string[] = [];

  page.on("request", request => {
    const url = request.url();
    if (new URL(url).hostname === "cdn.jsdelivr.net") cdnRequests.push(url);
    if (url.includes("solver_wasm_bg") && url.includes(".wasm")) solverWasm.push(url);
  });

  await page.goto("/learn/solve");
  await page.getByRole("button", { name: "Tiếp tục" }).click();
  await page.getByRole("button", { name: "Ký hiệu scramble" }).click();
  await page.locator("#home-scramble").fill("R U R' U'");
  await page.getByRole("button", { name: /Giải khối của tôi/ }).click();

  await expect(page.getByTestId("follow-moves")).toBeVisible({ timeout: 60_000 });

  expect(cdnRequests).toEqual([]);
  expect(solverWasm.length).toBeGreaterThan(0);
  const origin = new URL(page.url()).origin;
  for (const url of solverWasm) expect(new URL(url).origin).toBe(origin);

  await context.setOffline(true);
  await page
    .getByRole("navigation", { name: "Các bước giải" })
    .getByRole("button", { name: /Nhập khối/ })
    .click();
  await expect(page.getByRole("button", { name: /Giải khối của tôi/ })).toBeVisible({
    timeout: 60_000,
  });
  await page.locator("#home-scramble").fill("F R U R' U' F'");
  await page.getByRole("button", { name: /Giải khối của tôi/ }).click();

  await expect(page.getByTestId("follow-moves")).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText("Không thể chạy bộ giải")).toHaveCount(0);
  expect(cdnRequests).toEqual([]);

  await context.setOffline(false);
});
