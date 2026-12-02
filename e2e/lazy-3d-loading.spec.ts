import { expect, test } from "@playwright/test";

test("chỉ tải Cubing khi mở Timer và Three.js khi event cần canvas 3D", async ({ page }) => {
  const cubingRequests: string[] = [];
  const threeRequests: string[] = [];
  page.on("request", (request) => {
    const url = request.url();
    if (/\/cubing(?:[./-]|\.js)/i.test(url)) cubingRequests.push(url);
    if (/\/three(?:[./-]|\.js)/i.test(url)) threeRequests.push(url);
  });
  await page.route("**/api/trpc/cfopAccount.me**", (route) => route.fulfill({ contentType: "application/json", body: JSON.stringify([{ result: { data: { json: null } } }]) }));

  // Màn chọn cách giải chưa có khối 3D nên chưa cần tải Three.js.
  await page.goto("/learn/solve");
  await page.waitForLoadState("networkidle");
  expect(threeRequests).toEqual([]);

  await page.goto("/timer");
  const eventPicker = page.getByLabel("Loại khối");
  await expect(eventPicker).toHaveText(/3×3×3/);
  await expect.poll(() => cubingRequests.length, { timeout: 45_000 }).toBeGreaterThan(0);

  await eventPicker.click();
  await page.getByRole("option", { name: "4×4×4" }).click();
  await expect(page.getByLabel("Mô hình 4×4×4 3D")).toBeVisible({ timeout: 45_000 });
  await expect.poll(() => threeRequests.length, { timeout: 45_000 }).toBeGreaterThan(0);
});
