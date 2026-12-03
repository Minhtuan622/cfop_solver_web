import { expect, test } from "@playwright/test";

test("Học thêm mở thẳng phần Luyện: học ngay trong 2 thao tác, lộ trình PLL → OLL → F2L", async ({ page }) => {
  await page.goto("/learn/review");

  const tabs = page.getByRole("group", { name: "Chế độ xem Học thêm" });
  await expect(tabs.getByRole("button", { name: "Luyện" })).toHaveAttribute("aria-pressed", "true");

  const path = page.getByRole("region", { name: "Lộ trình học" });
  await expect(path.getByRole("listitem")).toHaveCount(4);
  await expect(path.getByRole("listitem").nth(0)).toContainText("PLL");
  await expect(path.getByRole("listitem").nth(1)).toContainText("OLL");
  await expect(path.getByRole("listitem").nth(2)).toContainText("F2L");
  await expect(path.getByRole("button", { name: /^PLL/ })).toHaveAttribute("aria-current", "step");

  const next = page.getByRole("region", { name: "Tiếp theo cho bạn" });
  await expect(next.getByRole("heading", { name: /^PLL · / })).toBeVisible();
  await expect(next).toContainText("Hôm nay: 3 trường hợp mới");

  // Thao tác 1: bắt đầu học.
  await next.getByRole("button", { name: "Bắt đầu học" }).click();
  const card = page.getByRole("region", { name: "Trường hợp đang học" });
  await expect(card).toBeVisible();
  await expect(card.getByTestId("case-scramble")).toBeVisible();
  await expect(page.getByRole("button", { name: "Chưa nhớ" })).toBeDisabled();

  // Thao tác 2: bấm giờ, dừng, chấm.
  await card.getByRole("button", { name: "Bắt đầu", exact: true }).click();
  await page.waitForTimeout(400);
  await card.getByRole("button", { name: "Dừng", exact: true }).click();
  await expect(page.getByRole("button", { name: "Nhớ rồi" })).toBeEnabled();
  await page.getByRole("button", { name: "Nhớ rồi" }).click();
  await expect(page.getByText("1/12 hôm nay")).toBeVisible();
  await expect(card).toBeVisible();

  // Thoát về trang chủ: tiến độ và nút "Học tiếp".
  await page.getByRole("button", { name: "Thoát" }).click();
  await expect(path.getByRole("listitem").nth(0)).toContainText("1/21 đã thuộc");
  await expect(next.getByRole("button", { name: "Học tiếp" })).toBeVisible();
});

test("từ Luyện mở Thư viện thì thấy nhóm event; link ?lane= vào thẳng Thư viện", async ({ page }) => {
  await page.goto("/learn/review");
  await page.getByRole("button", { name: "Mở Thư viện" }).first().click();
  const tabs = page.getByRole("group", { name: "Chế độ xem Học thêm" });
  await expect(tabs.getByRole("button", { name: "Thư viện" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("group", { name: "Loại khối" })).toBeVisible();

  await tabs.getByRole("button", { name: "Luyện" }).click();
  await expect(page.getByRole("region", { name: "Lộ trình học" })).toBeVisible();

  await page.goto("/learn/review?lane=cfop");
  await expect(tabs.getByRole("button", { name: "Thư viện" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("group", { name: "Loại khối" })).toBeVisible();
});
