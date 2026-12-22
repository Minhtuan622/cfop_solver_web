import { pickView } from "./helpers/pickView";
import { expect, test, type Page } from "@playwright/test";

async function signedOut(page: Page) {
  await page.route("**/api/trpc/cfopAccount.me**", route =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify([{ result: { data: { json: null } } }]),
    })
  );
}

test("mở link 2×2 thì điền scramble và tự giải", async ({ page }) => {
  await signedOut(page);
  await page.goto("/?k=222&s=" + encodeURIComponent("R U R' U' F2 R"));
  await expect(page.locator("#home-scramble")).toHaveValue("R U R' U' F2 R");
  await expect(page.getByTestId("other-puzzle-solution")).toBeVisible({ timeout: 120_000 });
});

test("mở link Clock thì tự giải", async ({ page }) => {
  await signedOut(page);
  await page.goto("/?k=clock&s=" + encodeURIComponent("UR3+ DR2- y2 U1+ ALL2-"));
  await expect(page.getByTestId("other-puzzle-solution")).toBeVisible({ timeout: 120_000 });
});

test("mở link 3×3 CFOP thì tự giải và vào thẳng màn Làm theo", async ({ page }) => {
  await signedOut(page);
  await page.goto("/?k=cfop&s=" + encodeURIComponent("R U R' U'"));
  await expect(page.getByTestId("follow-moves")).toBeVisible({ timeout: 180_000 });
  await expect(
    page.getByRole("navigation", { name: "Các bước giải" }).getByRole("button", { name: /Làm theo/ })
  ).toHaveAttribute("aria-current", "step");
});

test("mở link Roux thì tự giải và chia theo giai đoạn", async ({ page }) => {
  await signedOut(page);
  await page.goto("/?k=333roux&s=" + encodeURIComponent("R U R' U' F2 R"));
  await expect(page.getByTestId("follow-moves")).toBeVisible({ timeout: 180_000 });
  await expect(page.getByText(/^Bước 1 \/ \d+ · \d+ nước$/)).toBeVisible();
});

test("mở link FM thì tự giải và hiện từng nhóm nước", async ({ page }) => {
  await signedOut(page);
  await page.goto("/?k=fm&s=" + encodeURIComponent("R U R' U'"));
  await expect(page.getByText(/FM \(Fewest Moves\) · \d+ nước/).first()).toBeVisible({ timeout: 180_000 });
  await expect(page.getByTestId("follow-moves")).toBeVisible();
});

test("nút Chia sẻ link ở màn Làm theo dựng link của đầu vào vừa giải", async ({ page }) => {
  await signedOut(page);
  await page.goto("/learn/solve");
  await page.getByRole("button", { name: /^CFOP/ }).click();
  await pickView(page, "Ký hiệu scramble");
  await page.locator("#home-scramble").fill("R U F2");
  await page.getByRole("button", { name: /Giải khối của tôi/ }).click();
  await expect(page.getByTestId("follow-moves")).toBeVisible({ timeout: 180_000 });
  await expect(page.getByRole("button", { name: "Chia sẻ link" })).toHaveAttribute(
    "data-share-url",
    /\/\?k=cfop&s=R\+U\+F2$/
  );
});

test("khối khác vẫn dùng bộ giải riêng và có nút Chia sẻ link", async ({ page }) => {
  await signedOut(page);
  await page.goto("/learn/solve");
  await page.getByText("Khối khác hoặc phương pháp khác?").click();
  await page.getByRole("button", { name: "Pyraminx" }).click();
  await expect(page.locator("#home-scramble")).not.toHaveValue("", { timeout: 30_000 });
  await expect(page.getByRole("button", { name: "Chia sẻ link" })).toHaveAttribute(
    "data-share-url",
    /\/\?k=pyram&s=/
  );
});

test("link sai bị bỏ qua, trang vẫn dùng bình thường", async ({ page }) => {
  await signedOut(page);
  await page.goto("/?k=hack&s=" + encodeURIComponent("<script>"));
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByText("<script>")).toHaveCount(0);
  await expect(page.getByRole("alert")).toHaveCount(0);
});
