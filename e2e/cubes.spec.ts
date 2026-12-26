import { expect, test } from "@playwright/test";

test("thêm khối ở Sổ khối, giải ở Bấm giờ thì lượt tính cho khối đó", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("cfop-timer-inspection", "off"));
  await page.goto("/cubes");
  await page.getByRole("button", { name: "Thêm khối" }).click();
  await page.getByLabel("Tên khối").fill("WeiLong V11");
  await page.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(page.getByRole("heading", { name: "WeiLong V11" })).toBeVisible();
  await expect(page.getByText("Đang dùng")).toBeVisible();

  await page.getByRole("button", { name: "Ghi bảo dưỡng" }).click();
  await page.getByRole("button", { name: "Ghi lại" }).click();
  await page.getByRole("button", { name: "Đóng", exact: true }).first().click();
  await expect(page.getByText("Bôi trơn hôm nay, đã giải 0 lượt từ đó")).toBeVisible();

  await page.goto("/timer");
  await expect(page.getByLabel("Khối", { exact: true })).toContainText("WeiLong V11");
  await page.keyboard.down("Space");
  await page.waitForTimeout(700);
  await page.keyboard.up("Space");
  await page.waitForTimeout(600);
  await page.keyboard.press("Space");
  await expect
    .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("cfop-solve-history-v1") ?? "[]")[0]?.cubeId ?? ""))
    .not.toBe("");

  await page.goto("/cubes");
  await expect(page.getByText("1 lượt đã ghi")).toBeVisible();
});
