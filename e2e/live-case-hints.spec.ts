import { expect, test } from "@playwright/test";

// Nghịch đảo của Sune viết cho thế cầm màu cross (trắng) ở đáy: theo thế đó cross và F2L đã xong, còn đúng một case OLL.
const SOLVE = {
  id: "live-case-1",
  createdAt: Date.now(),
  elapsedMs: 12_000,
  inspectionMs: 0,
  input: "L D2 L' D' L D' L'",
  inputKind: "scramble",
  moves: 0,
  penalty: "none",
  solution: "",
  note: "",
  tags: [],
  phaseSplits: [],
  eventId: "333",
  source: "timer",
};

test("nhập solution: tự nhận diện case OLL và gợi ý công thức thêm bằng một chạm", async ({ page }) => {
  await page.addInitScript(solve => {
    window.localStorage.setItem("cfop-solve-history-v1", JSON.stringify([solve]));
  }, SOLVE);
  await page.goto("/history");
  const edit = page.getByRole("button", { name: /Sửa|Chỉnh sửa/ }).first();
  // Màn hình máy tính mở chi tiết lượt giải trong hộp thoại: chọn lượt giải trước rồi mới có nút Sửa.
  if (!(await edit.isVisible())) {
    await page.locator("li > button").filter({ hasText: /12[.,]00/ }).first().click();
  }
  await edit.click();
  const dialog = page.getByRole("dialog");

  const steps = dialog.locator("section[aria-live=polite] li");
  await expect(steps.filter({ hasText: "F2L 4/4" })).toBeVisible();
  await expect(steps.filter({ hasText: "OLL: OLL 27" })).toBeVisible();

  await dialog.getByRole("button", { name: "Thêm vào lời giải" }).click();
  await expect(dialog.getByText("7 nước")).toBeVisible();
  // Làm xong OLL thì tên case vẫn được giữ lại, PLL được tính là xong (cube đã giải).
  await expect(steps.filter({ hasText: "OLL: OLL 27" })).toBeVisible();
  await expect(dialog.getByText("Khối đã giải xong.")).toBeVisible();
  // Lời giải vừa thêm theo gợi ý phải lưu được.
  await dialog.getByRole("button", { name: /Lưu/ }).click();
  await expect(dialog).toBeHidden();
});
