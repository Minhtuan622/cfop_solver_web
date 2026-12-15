import { expect, test } from "@playwright/test";

// Scramble là nghịch đảo của Sune: cross và F2L đã xong, còn đúng một case OLL.
const SOLVE = {
  id: "live-case-1",
  createdAt: Date.now(),
  elapsedMs: 12_000,
  inspectionMs: 0,
  input: "R U2 R' U' R U' R'",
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
  await expect(dialog.getByText("7 moves")).toBeVisible();
  // Làm xong OLL thì tên case vẫn được giữ lại, PLL được tính là xong (cube đã giải).
  await expect(steps.filter({ hasText: "OLL: OLL 27" })).toBeVisible();
  await expect(dialog.getByText("Khối đã giải xong.")).toBeVisible();
});
