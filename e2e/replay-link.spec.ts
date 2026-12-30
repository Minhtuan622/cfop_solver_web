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

test("link chia sẻ từ video giữ nguồn dữ liệu và không gọi số nước quy đổi là TPS", async ({ page }) => {
  const query = new URLSearchParams({
    event: "333", scramble: "R U", solution: "U' R L' R' L R'",
    ms: "1800", frame: "wca", source: "video",
  });
  await page.goto(`/replay?${query}`);
  await expect(page.getByRole("button", { name: "Phát lời giải" })).toBeEnabled();
  const stats = page.getByRole("region", { name: "Thông số" });
  await expect(stats.getByText("Số nước quy đổi")).toBeVisible();
  await expect(stats.getByRole("definition").filter({ hasText: /^6$/ })).toBeVisible();
  await expect(stats.getByText(/Thời gian đã đánh dấu.*1.80/)).toBeVisible();
  await expect(stats.getByText("TPS", { exact: true })).toHaveCount(0);
  await expect(stats.getByText(/không đo được.*tốc độ xoay thực/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Thử scramble này" })).toBeVisible();
});
