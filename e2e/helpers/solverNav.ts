import type { Page } from "@playwright/test";

/** Mở bộ giải riêng của một khối hoặc phương pháp khác (2×2×2, Pyraminx, 3×3 BLD, 3×3 Roux...) từ màn chọn cách giải. */
export async function openOtherSolver(page: Page, label: string) {
  await page.goto("/learn/solve");
  await page.getByText("Khối khác hoặc phương pháp khác?").click();
  await page.getByRole("button", { name: label, exact: true }).click();
}
