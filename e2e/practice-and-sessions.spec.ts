import { expect, test, type Page } from "@playwright/test";

async function choose(page: Page, label: string, option: string | RegExp) {
  await page.getByLabel(label).click();
  await page.getByRole("option", { name: option }).click();
}

async function choosePractice(page: Page, option: string | RegExp) {
  await page.getByRole("button", { name: "Tùy chọn", exact: true }).click();
  await choose(page, "Chế độ luyện", option);
  await page.keyboard.press("Escape");
}

test("chế độ luyện OLL random case, lưu vào phiên luyện riêng và đổi case khi bấm Mới", async ({ page }) => {
  await page.goto("/timer");
  await choosePractice(page, "Luyện OLL (57 trường hợp)");
  const chip = page.getByTestId("practice-case");
  await expect(chip).toBeVisible();
  const first = (await chip.textContent())?.trim() ?? "";
  expect(first).toMatch(/^OLL/);

  // Phiên được chuyển sang phiên luyện riêng, không phải Mặc định.
  await expect(page.getByLabel("Phiên")).toContainText("Luyện OLL");

  // Không lặp case liền nhau.
  await page.getByRole("button", { name: "Tạo trường hợp mới" }).first().click();
  await expect(chip).not.toHaveText(first);

  // Alg ẩn cho tới khi bấm xem.
  await page.getByRole("button", { name: "Xem công thức" }).click();
  await expect(page.getByRole("button", { name: "Ẩn công thức" })).toBeVisible();

  // Quay về chuẩn thì chip biến mất và về phiên Mặc định.
  await choosePractice(page, /Scramble ngẫu nhiên/);
  await expect(chip).toBeHidden();
  await expect(page.getByLabel("Phiên")).toContainText("Mặc định");
});

test("tạo phiên mới và gộp về Mặc định", async ({ page }) => {
  await page.goto("/timer");
  await page.getByRole("button", { name: "Tùy chọn", exact: true }).click();
  // Ô chọn phiên trong bảng Tùy chọn (ngoài thanh công cụ còn một ô nữa).
  const phien = page.getByRole("dialog").getByLabel("Phiên");
  await page.getByRole("button", { name: "Quản lý phiên" }).click();
  await page.getByLabel("Tạo phiên mới").fill("Buổi sáng");
  await page.getByRole("button", { name: "Tạo", exact: true }).click();
  // Tạo xong thì bảng Tùy chọn tự đóng để tập tiếp; mở lại để kiểm tra và gộp.
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Tùy chọn", exact: true }).click();
  await expect(phien).toContainText("Buổi sáng");
  await page.getByRole("button", { name: "Quản lý phiên" }).click();
  await page.getByRole("button", { name: "Gộp và xóa phiên" }).click();
  await expect(phien).toContainText("Mặc định");
  await expect(phien).not.toContainText("Buổi sáng");
});
