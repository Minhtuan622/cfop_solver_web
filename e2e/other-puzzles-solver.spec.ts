import { expect, test, type Page } from "@playwright/test";
import { openOtherSolver } from "./helpers/solverNav";

async function signedOut(page: Page) {
  await page.route("**/api/trpc/cfopAccount.me**", route =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify([{ result: { data: { json: null } } }]),
    })
  );
}

const CASES = [
  { name: "2×2×2", scramble: "R U R' U' F2 R" },
  { name: "Pyraminx", scramble: "R U L' B' u" },
  { name: "Skewb", scramble: "R L' B R' L" },
  { name: "Megaminx", scramble: "R++ D-- R-- D++ U" },
  { name: "Square-1", scramble: "(1,0)/ (2,5)/ (-3,-3)/ (3,0)/ (-5,4)/ (-1,0)/ (-3,0)/ (4,0)/ (5,0)/ (2,0)/" },
  { name: "Clock", scramble: "UR3+ DR2- DL5+ UL1- U4+ R3- D2+ L1+ ALL3+ y2 U2- R1+ D3- ALL1-" },
  // Khối lớn giải trong Web Worker bằng bản Rust/WASM.
  { name: "5×5 BLD (bịt mắt)", scramble: "Rw U2 3Fw' D L2 Bw R' 2U F2 Lw' D2 3Rw B U' Fw2 L' 2D R2 Uw B'" },
  { name: "7×7 Reduction", scramble: "3Rw U2 Fw' 2D L2 3Bw R' Uw F2 3Lw' D2 Rw B U' 3Fw2 L' Dw R2 2U B'" },
] as const;

for (const { name, scramble } of CASES) {
  test(`giải ${name} từ scramble và hiện lời giải`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(String(error).slice(0, 200)));
    await signedOut(page);
    await openOtherSolver(page, name);
    await expect(page.locator("#home-scramble")).not.toHaveValue("", { timeout: 30_000 });
    await page.locator("#home-scramble").fill(scramble);
    await page.getByRole("button", { name: "Tìm cách giải" }).click();

    const solution = page.getByTestId("other-puzzle-solution");
    await expect(solution).toBeVisible({ timeout: 120_000 });
    await expect(solution).not.toHaveText("");
    await expect(page.getByRole("alert")).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}

test("scramble sai ký hiệu báo lỗi dễ hiểu thay vì treo", async ({ page }) => {
  await signedOut(page);
  await openOtherSolver(page, "2×2×2");
  await page.locator("#home-scramble").fill("Q Q Q");
  await page.getByRole("button", { name: "Tìm cách giải" }).click();
  await expect(page.getByRole("alert")).toBeVisible({ timeout: 60_000 });
});

test("FM (Fewest Moves) giải scramble và hiện từng nhóm nước", async ({ page }) => {
  await signedOut(page);
  await page.goto("/learn/solve");
  await page.getByRole("button", { name: /^FM/ }).click();
  await page.getByRole("button", { name: "Tiếp tục" }).click();
  await page.getByRole("button", { name: "Ký hiệu scramble" }).click();
  await page.locator("#home-scramble").fill("R U R' U' F2 R");
  await page.getByRole("button", { name: /Giải khối của tôi/ }).click();
  await expect(page.getByTestId("follow-moves")).toBeVisible({ timeout: 120_000 });
  await expect(page.getByText(/FM \(Fewest Moves\) · \d+ nước/).first()).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("FM: khối tô màu đã giải sẵn thì báo không cần xoay", async ({ page }) => {
  await signedOut(page);
  await page.goto("/learn/solve");
  await page.getByRole("button", { name: /^FM/ }).click();
  await page.getByRole("button", { name: "Tiếp tục" }).click();
  await expect(page.getByRole("button", { name: "Tô màu" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: /Giải khối của tôi/ })).toBeEnabled({ timeout: 60_000 });
  await page.getByRole("button", { name: /Giải khối của tôi/ }).click();
  await expect(page.getByText("Khối này đã được giải sẵn")).toBeVisible({ timeout: 120_000 });
});

for (const [id, name] of [["222", "2×2×2"], ["pyram", "Pyraminx"], ["skewb", "Skewb"], ["minx", "Megaminx"]] as const) {
  test(`${name}: nhóm Scramble / Trạng thái có mặt và tô màu giải được`, async ({ page }) => {
    await signedOut(page);
    await openOtherSolver(page, name);
    await expect(page.getByRole("button", { name: "Scramble", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Trạng thái khối" }).click();

    await expect(page.locator("[data-sticker]").first()).toBeVisible({ timeout: 60_000 });
    await page.getByRole("button", { name: "Tìm cách giải" }).click();
    await expect(page.getByTestId("other-puzzle-solution")).toBeVisible({ timeout: 120_000 });
    await expect(page.getByRole("alert")).toHaveCount(0);

    const colors = page.getByRole("group", { name: "Bảng màu" }).getByRole("button");
    await colors.nth(1).click();
    await page.locator("[data-sticker^=\"CORNERS-l0\"]").first().click({ force: true });
    await page.getByRole("button", { name: "Tìm cách giải" }).click();
    await expect(page.getByRole("alert")).toBeVisible({ timeout: 120_000 });
    void id;
  });
}

test("Clock: nhập trạng thái bằng mặt số rồi giải", async ({ page }) => {
  await signedOut(page);
  await openOtherSolver(page, "Clock");
  await page.getByRole("button", { name: "Trạng thái" }).click();
  for (const dial of [2, 3, 5, 6]) await page.locator(`[data-dial="${dial - 1}"]`).click();
  await page.locator('[data-dial="9"]').click({ button: "right" });
  await page.getByRole("button", { name: "Tìm cách giải" }).click();
  await expect(page.getByTestId("other-puzzle-solution")).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("4×4 Reduction: tô màu 96 nhãn dán, khối đã giải thì báo sẵn, sai màu thì báo lỗi", async ({ page }) => {
  await signedOut(page);
  await openOtherSolver(page, "4×4 Reduction");
  await page.getByRole("button", { name: "Trạng thái khối" }).click();
  await expect(page.locator("[data-sticker]")).toHaveCount(96, { timeout: 60_000 });

  await page.getByRole("button", { name: "Tìm cách giải" }).click();
  await expect(page.getByTestId("other-puzzle-solution")).toContainText("Khối đã được giải", { timeout: 60_000 });

  await page.getByRole("group", { name: "Bảng màu" }).getByRole("button").nth(1).click();
  await page.locator('[data-sticker="0"]').dispatchEvent("pointerdown");
  await page.getByRole("button", { name: "Tìm cách giải" }).click();
  await expect(page.getByRole("alert")).toBeVisible({ timeout: 60_000 });

  await page.getByRole("button", { name: "Hoàn tác" }).click();
  await page.getByRole("button", { name: "Tìm cách giải" }).click();
  await expect(page.getByTestId("other-puzzle-solution")).toContainText("Khối đã được giải", { timeout: 60_000 });
});

test("5×5 Yau: tô màu 150 nhãn dán, khối đã giải thì báo sẵn, sai màu thì báo lỗi", async ({ page }) => {
  await signedOut(page);
  await openOtherSolver(page, "5×5 Yau");
  await page.getByRole("button", { name: "Trạng thái khối" }).click();
  await expect(page.locator("[data-sticker]")).toHaveCount(150, { timeout: 60_000 });

  await page.getByRole("button", { name: "Tìm cách giải" }).click();
  await expect(page.getByTestId("other-puzzle-solution")).toContainText("Khối đã được giải", { timeout: 60_000 });

  await page.getByRole("group", { name: "Bảng màu" }).getByRole("button").nth(1).click();
  await page.locator('[data-sticker="0"]').dispatchEvent("pointerdown");
  await page.getByRole("button", { name: "Tìm cách giải" }).click();
  await expect(page.getByRole("alert")).toBeVisible({ timeout: 60_000 });
});

test("6×6 Yau: tô màu 216 nhãn dán và nhận khối đã giải", async ({ page }) => {
  await signedOut(page);
  await openOtherSolver(page, "6×6 Yau");
  await page.getByRole("button", { name: "Trạng thái khối" }).click();
  await expect(page.locator("[data-sticker]")).toHaveCount(216, { timeout: 60_000 });

  await page.getByRole("button", { name: "Tìm cách giải" }).click();
  await expect(page.getByTestId("other-puzzle-solution")).toContainText("Khối đã được giải", { timeout: 60_000 });

  await page.getByRole("group", { name: "Bảng màu" }).getByRole("button").nth(1).click();
  await page.locator('[data-sticker="0"]').dispatchEvent("pointerdown");
  await page.getByRole("button", { name: "Tìm cách giải" }).click();
  await expect(page.getByRole("alert")).toBeVisible({ timeout: 60_000 });
});

test("7×7 Hoya: tô màu 294 nhãn dán và nhận khối đã giải", async ({ page }) => {
  await signedOut(page);
  await openOtherSolver(page, "7×7 Hoya");
  await page.getByRole("button", { name: "Trạng thái khối" }).click();
  await expect(page.locator("[data-sticker]")).toHaveCount(294, { timeout: 60_000 });

  await page.getByRole("button", { name: "Tìm cách giải" }).click();
  await expect(page.getByTestId("other-puzzle-solution")).toContainText("Khối đã được giải", { timeout: 60_000 });

  await page.getByRole("group", { name: "Bảng màu" }).getByRole("button").nth(1).click();
  await page.locator('[data-sticker="0"]').dispatchEvent("pointerdown");
  await page.getByRole("button", { name: "Tìm cách giải" }).click();
  await expect(page.getByRole("alert")).toBeVisible({ timeout: 60_000 });
});
