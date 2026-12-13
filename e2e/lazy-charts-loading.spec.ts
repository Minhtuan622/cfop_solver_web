import { expect, test, type Page } from "@playwright/test";

// recharts (~110 KB gzip) chỉ dùng ở phần phân tích và trang Kết quả/Hồ sơ.
// Trang chủ và đồng hồ bấm giờ không được tải nó trước khi người dùng cần biểu đồ.
// Nhận ra recharts qua tên class nó gắn lên biểu đồ, vì tên chunk đổi theo bản build.
function watchChartScripts(page: Page) {
  const hits: string[] = [];
  const pending: Promise<void>[] = [];
  page.on("response", response => {
    const url = response.url();
    if (!/\.js(?:\?|$)/.test(url)) return;
    pending.push(
      response
        .text()
        .then(body => {
          if (body.includes("recharts-wrapper")) hits.push(url);
        })
        .catch(() => undefined)
    );
  });
  return async () => {
    await Promise.all(pending);
    return hits;
  };
}

test("trang chủ và đồng hồ bấm giờ không tải thư viện biểu đồ", async ({ page }) => {
  await page.route("**/api/trpc/cfopAccount.me**", route =>
    route.fulfill({ contentType: "application/json", body: JSON.stringify([{ result: { data: { json: null } } }]) })
  );
  const chartScripts = watchChartScripts(page);

  await page.goto("/");
  await page.waitForLoadState("networkidle");
  expect(await chartScripts()).toEqual([]);

  await page.goto("/timer");
  await expect(page.getByLabel("Loại khối")).toHaveText(/3×3×3/);
  await page.waitForLoadState("networkidle");
  expect(await chartScripts()).toEqual([]);
});
