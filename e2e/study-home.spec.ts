import { expect, test } from "@playwright/test";

test("Học thêm mở thẳng phần Luyện: học ngay trong 2 thao tác, lộ trình PLL → OLL → F2L", async ({ page }) => {
  await page.goto("/learn/review");

  const practiceToday = page.getByRole("button", { name: "Luyện hôm nay" });
  await expect(practiceToday).toHaveAttribute("aria-pressed", "true");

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

test("từ Luyện chọn bộ khác thì thấy nhóm event; link ?lane= vào thẳng mục Theo bộ", async ({ page }) => {
  await page.goto("/learn/review");
  await page.getByRole("button", { name: "Chọn bộ khác" }).first().click();
  const practiceToday = page.getByRole("button", { name: "Luyện hôm nay" });
  await expect(practiceToday).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByRole("group", { name: "Loại khối" })).toBeVisible();

  await practiceToday.click();
  await expect(page.getByRole("region", { name: "Lộ trình học" })).toBeVisible();

  await page.goto("/learn/review?lane=cfop");
  await expect(practiceToday).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByRole("group", { name: "Loại khối" })).toBeVisible();
});

test("chọn đúng trường hợp để luyện trong 3 thao tác: Ôn tập → OLL → trường hợp", async ({ page }) => {
  await page.goto("/");
  // Thao tác 1: ô "Ôn tập" trên Trang chủ.
  await page.getByRole("link", { name: "Ôn tập" }).first().click();
  // Thao tác 2: ô OLL trong lộ trình mở bảng mọi trường hợp.
  await page.getByRole("region", { name: "Lộ trình học" }).getByRole("button", { name: /^OLL/ }).click();
  const picker = page.getByRole("dialog", { name: /Chọn trường hợp OLL/ });
  await expect(picker.getByRole("button", { name: /^OLL / })).toHaveCount(57);
  // Thao tác 3: bấm trường hợp là vào luyện luôn.
  await picker.getByRole("button", { name: /^OLL 27/ }).click();
  const card = page.getByRole("region", { name: "Trường hợp đang học" });
  await expect(card.getByRole("heading", { name: /^OLL 27/ })).toBeVisible();
});

test("Theo bộ: đổi trường hợp ngay từ thẻ luyện", async ({ page }) => {
  await page.goto("/learn/review?lane=cfop");
  await page.getByRole("button", { name: "Chọn trường hợp", exact: true }).click();
  const picker = page.getByRole("dialog", { name: "Chọn trường hợp" });
  await picker.getByText("OLL", { exact: true }).click();
  await picker.getByText(/^OLL 27/).click();
  await expect(picker).toBeHidden();
  await expect(page.getByRole("heading", { name: /^OLL 27/ })).toBeVisible();
});

test("Thư viện: luyện một trường hợp ngay từ danh sách", async ({ page }) => {
  await page.goto("/learn/catalog");
  await page.getByText("OLL", { exact: true }).first().click();
  await page.getByRole("button", { name: "Luyện", exact: true }).first().click();
  await expect(page).toHaveURL(/learn\/review\?.*case=OLL-01/);
  await expect(page.getByRole("heading", { name: /^OLL 1$/ })).toBeVisible();
});

test("đang luyện vẫn đổi được trường hợp ngay trên thẻ", async ({ page }) => {
  await page.goto("/learn/review");
  await page.getByRole("button", { name: "Bắt đầu học" }).click();
  const card = page.getByRole("region", { name: "Trường hợp đang học" });
  await card.getByRole("button", { name: "Chọn trường hợp", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: /^H perm/ }).click();
  await expect(card.getByRole("heading", { name: /^H perm/ })).toBeVisible();
});

test("bộ nhỏ: bảng chọn hiện thẳng trường hợp, không phải mở nhóm", async ({ page }) => {
  await page.goto("/learn/review?lane=2x2");
  await page.getByRole("button", { name: "Chọn trường hợp", exact: true }).click();
  const picker = page.getByRole("dialog", { name: "Chọn trường hợp" });
  await picker.getByText("CLL Antisune 3").click();
  await expect(page.getByRole("heading", { name: "CLL Antisune 3" })).toBeVisible();
});

test("Lộ trình: bài PLL đầy đủ mở thẳng phần luyện PLL", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/learn");
  await page.getByRole("button", { name: /^Chặng 3/ }).click();
  await page.getByRole("button", { name: /PLL đầy đủ/ }).click();
  await page.getByRole("link", { name: "Luyện trong Ôn tập" }).click();
  await expect(page).toHaveURL(/learn\/review\?path=pll/);
  await expect(page.getByRole("button", { name: /PLL/, includeHidden: false }).and(page.locator('[aria-current="step"]'))).toBeVisible();
});

test("Ôn tập: nút Khối khác mở thẳng bảng chọn trường hợp của khối đó", async ({ page }) => {
  await page.goto("/learn/review");
  await page.getByRole("button", { name: "Khối khác" }).click();
  await page.getByRole("dialog").getByRole("radio", { name: "Pyraminx" }).click();
  await expect(page.getByRole("dialog", { name: "Chọn trường hợp" })).toBeVisible();
});
