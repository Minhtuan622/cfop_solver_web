import type { Page } from "@playwright/test";

/** Đổi mục xem (tab, cách nhập…) trong bảng Tùy chọn của trang. */
export async function pickView(page: Page, name: string | RegExp) {
  await page.locator("[data-page-options]").first().click();
  await page.getByRole("radio", { name, exact: typeof name === "string" }).click();
}

/** Chọn nguồn đầu vào của bộ giải khối khác. */
export async function pickInputSource(page: Page, name: string) {
  await page.getByRole("combobox", { name: "Nguồn đầu vào" }).click();
  await page.getByRole("option", { name, exact: true }).click();
}
