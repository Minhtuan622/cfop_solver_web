import { pickView } from "./helpers/pickView";
import { expect, test } from "@playwright/test";

test("trang đầu không tải .wasm của bộ giải; chỉ tải sau khi bấm giải", async ({
  page,
}) => {
  const solverWasm: string[] = [];
  page.on("request", request => {
    const url = request.url();
    if (url.includes("solver_wasm_bg") && url.includes(".wasm")) solverWasm.push(url);
  });

  await page.goto("/learn/solve");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: /^CFOP/ }).click();
  await pickView(page, "Ký hiệu scramble");
  await expect(page.locator("#home-scramble")).toBeVisible();
  await page.waitForTimeout(1500);
  expect(solverWasm).toEqual([]);

  await page.locator("#home-scramble").fill("R U R' U'");
  await page.getByRole("button", { name: /Giải khối của tôi/ }).click();

  await expect(page.getByTestId("follow-moves")).toBeVisible({ timeout: 60_000 });
  expect(solverWasm.length).toBeGreaterThan(0);
  await expect(page.getByText("Không thể chạy bộ giải")).toHaveCount(0);
});
