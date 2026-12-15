import { expect, test } from "@playwright/test";

test("Lộ trình 6×6: chọn loại khối hiện chặng, bài và lời giải mẫu", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(String(error).slice(0, 200)));
  await page.route("**/api/trpc/cfopAccount.me**", route =>
    route.fulfill({ contentType: "application/json", body: JSON.stringify([{ result: { data: { json: null } } }]) })
  );
  await page.addInitScript(() => window.localStorage.setItem("cfop-learn-track-v1", "666"));
  await page.goto("/learn");
  await expect(page.getByRole("heading", { name: "Học giải Rubik 6×6 từ con số 0" })).toBeVisible();
  await expect(page.getByText("Làm quen 6×6")).toBeVisible();
  const firstLesson = page.getByRole("button", { name: /^6×6 khác 5×5 chỗ nào/ });
  await expect(firstLesson).toBeVisible();
  const sample = page.getByRole("link", { name: "Xem lời giải 6×6 mẫu" }).first();
  // Máy tính không mở sẵn bài nào để cả chặng vừa một màn hình: mở bài đầu rồi mới thấy lời giải mẫu.
  if (!(await sample.isVisible())) await firstLesson.click();
  await expect(sample).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
  expect(errors).toEqual([]);
});
