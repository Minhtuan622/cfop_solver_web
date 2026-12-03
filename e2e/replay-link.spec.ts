import { expect, test } from "@playwright/test";

test("link chia sẻ mở trang xem lại 3D cho 2×2 và báo lỗi khi solution không giải xong", async ({ page }) => {
  await page.goto("/replay?event=222&scramble=R%20U%20F%27&solution=F%20U%27%20R%27&ms=4321");
  await expect(page.getByRole("heading", { name: "Xem lại lượt giải" })).toBeVisible();
  await expect(page.getByRole("definition").filter({ hasText: "00:04.32" })).toBeVisible();
  const play = page.getByRole("button", { name: "Phát lời giải" });
  await expect(play).toBeEnabled();
  await play.click();

  await page.goto("/replay?event=222&scramble=R%20U%20F%27&solution=F");
  await expect(page.getByText("Liên kết không hợp lệ hoặc lời giải không giải xong scramble")).toBeVisible();

  await page.goto("/replay?event=222&scramble=R");
  await expect(page.getByText("Liên kết không hợp lệ hoặc lời giải không giải xong scramble")).toBeVisible();
});
