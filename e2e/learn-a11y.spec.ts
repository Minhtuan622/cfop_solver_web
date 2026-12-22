import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// Học, Thư viện, Luyện trên điện thoại: giữ trợ năng và vài lỗi giao diện đã sửa.
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

async function open(page: Page, path: string) {
  await page.route("**/api/trpc/cfopAccount.me**", route =>
    route.fulfill({ contentType: "application/json", body: JSON.stringify([{ result: { data: { json: null } } }]) })
  );
  await page.goto(path);
  await expect(page.locator("main h1, main h2").first()).toBeVisible({ timeout: 30_000 });
}

async function expectAccessible(page: Page) {
  await page.evaluate(() => Promise.all(document.getAnimations().map(animation => animation.finished.catch(() => null))));
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(violations.map(violation => `${violation.id}: ${violation.nodes[0]!.html.slice(0, 120)}`)).toEqual([]);
  const small = await page.locator("main button:visible").evaluateAll(buttons =>
    buttons.map(button => button.getBoundingClientRect()).filter(box => box.width < 44 || box.height < 44).length
  );
  expect(small, "nút nhỏ hơn 44px").toBe(0);
}

for (const colorScheme of ["light", "dark"] as const) {
  test(`trợ năng Học, Thư viện, Luyện (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    for (const path of ["/learn", "/learn/catalog", "/learn/review"]) {
      await open(page, path);
      await expectAccessible(page);
    }
  });
}

test("bài Ký hiệu: tốc độ quay là một nút đổi vòng", async ({ page }) => {
  await open(page, "/learn");
  await page.getByRole("button", { name: /Ký hiệu mặt/ }).click();
  const speed = page.getByRole("button", { name: /Tốc độ quay/ });
  await expect(speed).toHaveCount(1);
  await expect(speed).toContainText("Vừa");
  await speed.click();
  await expect(speed).toContainText("Nhanh");
});

test("bắt đầu học thì tiêu điểm vào thẻ luyện", async ({ page }) => {
  await open(page, "/learn/review");
  await page.getByRole("button", { name: "Bắt đầu học" }).click();
  const card = page.getByRole("region", { name: "Trường hợp đang học" });
  await expect(card).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.activeElement !== document.body)).toBe(true);
});

test("scramble của case có nhãn riêng", async ({ page }) => {
  await open(page, "/learn/review?lane=roux");
  await expect(page.getByTestId("case-scramble").getByText("Xáo khối để tạo trường hợp")).toBeVisible({ timeout: 30_000 });
});
