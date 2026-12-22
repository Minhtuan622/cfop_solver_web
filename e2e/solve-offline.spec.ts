import { pickView } from "./helpers/pickView";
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
  await page.getByRole("button", { name: /^CFOP/ }).click();
  await pickView(page, "Ký hiệu scramble");
  await page.locator("#home-scramble").fill("R U R' U'");
  await page.getByRole("button", { name: /Giải khối của tôi/ }).click();

  await expect(page.getByTestId("follow-moves")).toBeVisible({ timeout: 60_000 });

  expect(cdnRequests).toEqual([]);
  expect(solverWasm.length).toBeGreaterThan(0);
  const origin = new URL(page.url()).origin;
  for (const url of solverWasm) expect(new URL(url).origin).toBe(origin);

  // Chờ mô hình 3D của bước giải tải xong rồi mới tắt mạng. Dev server nạp từng
  // module khi cần, và cây module 3D có lúc ngừng gửi request hơn 500 ms giữa chừng
  // nên chỉ chờ networkidle là chưa đủ (CI #1342): mạng tắt khi chunk 3D còn tải dở.
  await expect(page.getByText(/Đang tải mô hình 3D/)).toHaveCount(0, { timeout: 60_000 });
  await page.waitForLoadState("networkidle");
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
  await expect(page.getByText("Đã xảy ra lỗi không mong muốn")).toHaveCount(0);
  expect(cdnRequests).toEqual([]);

  await context.setOffline(false);
});
