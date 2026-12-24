import { expect, test } from "@playwright/test";

async function anonymous(page: import("@playwright/test").Page) {
  await page.route("**/api/trpc/cfopAccount.me**", route =>
    route.fulfill({ contentType: "application/json", body: JSON.stringify([{ result: { data: { json: null } } }]) })
  );
}

test("2×2 cơ bản: link mẫu tự giải theo ba giai đoạn", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(String(error).slice(0, 200)));
  await anonymous(page);
  await page.goto(`/learn/solve?k=222lbl&s=${encodeURIComponent("R U2 R' F2 U R U' R2 F U2")}`);
  const solution = page.getByRole("region", { name: "Lời giải" });
  await expect(solution).toBeVisible({ timeout: 120_000 });
  for (const phase of [/Tầng 1 \(bốn góc\)/, /Định hướng góc \(tầng cuối\)/, /Hoán vị góc \(tầng cuối\)/])
    await expect(solution.getByRole("heading", { name: phase })).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("4×4 Reduction: link mẫu tự giải theo tâm, cạnh rồi như 3×3", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(String(error).slice(0, 200)));
  await anonymous(page);
  await page.goto(`/learn/solve?k=444red&s=${encodeURIComponent("R U R' F2 Rw U2 Fw' D L2 Uw B' Rw2 U F'")}`);
  const solution = page.getByRole("region", { name: "Lời giải" });
  await expect(solution).toBeVisible({ timeout: 120_000 });
  for (const phase of [/^Ghép tâm/, /^Ghép cạnh/, /^Hoa cúc/, /^Góc \(tầng 1\)/])
    await expect(solution.getByRole("heading", { name: phase })).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
  expect(errors).toEqual([]);
});

for (const [kind, label, phases] of [
  ["444yau", "Yau", [/^Ghép hai tâm đối diện/, /^Ghép tám cạnh còn lại/, /^PLL/]],
  ["444hoya", "Hoya", [/^Ghép bốn tâm/, /^Ghép tám cạnh còn lại/, /^PLL/]],
] as const) {
  test(`4×4 ${label}: link mẫu tự giải theo các giai đoạn của phương pháp`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(String(error).slice(0, 200)));
    await anonymous(page);
    await page.goto(`/learn/solve?k=${kind}&s=${encodeURIComponent("R U R' F2 Rw U2 Fw' D L2 Uw B' Rw2 U F'")}`);
    const solution = page.getByRole("region", { name: "Lời giải" });
    await expect(solution).toBeVisible({ timeout: 120_000 });
    for (const phase of phases) await expect(solution.getByRole("heading", { name: phase }).first()).toBeVisible();
    await expect(page.getByRole("alert")).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}

test("4×4 BLD: link mẫu tự giải và hiện dòng ghi nhớ", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(String(error).slice(0, 200)));
  await anonymous(page);
  await page.goto(`/learn/solve?k=444bld&s=${encodeURIComponent("R U R' F2 Rw U2 Fw' D L2 Uw B' Rw2 U F'")}`);
  const solution = page.getByRole("region", { name: "Lời giải" });
  await expect(solution).toBeVisible({ timeout: 120_000 });
  for (const phase of [/^Wing/, /^Góc/, /^Tâm/]) await expect(solution.getByRole("heading", { name: phase }).first()).toBeVisible();
  await expect(solution.getByText(/Ghi nhớ:/).first()).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
  expect(errors).toEqual([]);
});

async function pickTrack(page: import("@playwright/test").Page, name: string) {
  await page.getByRole("combobox", { name: "Loại khối" }).click();
  await page.getByRole("option", { name, exact: true }).click();
}

/** Máy tính chỉ hiện một chặng mỗi lần: chọn chặng đó trong bảng Tùy chọn nếu có. */
async function openStage(page: import("@playwright/test").Page, n: number) {
  await page.locator("[data-page-options]").first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  const stage = page.getByRole("radio", { name: `Chặng ${n}`, exact: true });
  if (await stage.isVisible()) await stage.click();
  else await page.keyboard.press("Escape");
}

test("lộ trình: chuyển giữa 3×3, 2×2 và 4×4", async ({ page }) => {
  await anonymous(page);
  await page.goto("/learn");
  await expect(page.getByRole("heading", { name: "Học giải Rubik 3×3 từ con số 0" })).toBeVisible();
  await pickTrack(page, "2×2");
  await expect(page.getByRole("heading", { name: "Học giải Rubik 2×2 từ con số 0" })).toBeVisible();
  await openStage(page, 1);
  await expect(page.getByRole("heading", { name: "Phương pháp cơ bản" })).toBeVisible();
  await page.getByRole("button", { name: /Tầng 1: bốn góc/ }).click();
  await expect(page.getByText("Chạy R U R' U' lặp lại", { exact: false })).toBeVisible();
  await pickTrack(page, "4×4");
  await expect(page.getByRole("heading", { name: "Học giải Rubik 4×4 từ con số 0" })).toBeVisible();
  await openStage(page, 1);
  await expect(page.getByRole("heading", { name: "Phương pháp Reduction" })).toBeVisible();
  // Lựa chọn được nhớ khi quay lại.
  await page.reload();
  await expect(page.getByRole("heading", { name: "Học giải Rubik 4×4 từ con số 0" })).toBeVisible();
});

for (const [kind, label, phases] of [
  ["555red", "Reduction", [/^Ghép tâm/, /^Ghép cạnh/, /^PLL/]],
  ["555yau", "Yau", [/^Ghép hai tâm đối diện/, /^Ghép tám cạnh còn lại/, /^PLL/]],
  ["555hoya", "Hoya", [/^Ghép bốn tâm/, /^Ghép tám cạnh còn lại/, /^PLL/]],
  ["555bld", "BLD", [/^Wing/, /^Góc/, /^Tâm X/]],
] as const) {
  test(`5×5 ${label}: link mẫu tự giải theo các giai đoạn`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(String(error).slice(0, 200)));
    await anonymous(page);
    await page.goto(`/learn/solve?k=${kind}&s=${encodeURIComponent("R U R' F2 Rw U2 Fw' D L2 Uw B' 3Rw2 U F' 3Uw D2 Lw' B2 R2 U'")}`);
    const solution = page.getByRole("region", { name: "Lời giải" });
    await expect(solution).toBeVisible({ timeout: 180_000 });
    for (const phase of phases) await expect(solution.getByRole("heading", { name: phase }).first()).toBeVisible();
    await expect(page.getByRole("alert")).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}

for (const [kind, label, phases] of [
  ["666red", "Reduction", [/^Ghép tâm/, /^Ghép cạnh/, /^PLL/]],
  ["666yau", "Yau", [/^Ghép hai tâm đối diện/, /^Ghép tám cạnh còn lại/, /^PLL/]],
  ["666hoya", "Hoya", [/^Ghép bốn tâm/, /^Ghép tám cạnh còn lại/, /^PLL/]],
  ["666bld", "BLD", [/^Wing/, /^Góc/, /^Tâm/]],
] as const) {
  test(`6×6 ${label}: link mẫu tự giải theo các giai đoạn`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(String(error).slice(0, 200)));
    await anonymous(page);
    await page.goto(`/learn/solve?k=${kind}&s=${encodeURIComponent("R U R' F2 Rw U2 Fw' D L2 Uw B' 3Rw2 U F' 3Uw D2 Lw' B2 R2 U' 2L F2 3Fw")}`);
    const solution = page.getByRole("region", { name: "Lời giải" });
    await expect(solution).toBeVisible({ timeout: 240_000 });
    for (const phase of phases) await expect(solution.getByRole("heading", { name: phase }).first()).toBeVisible();
    await expect(page.getByRole("alert")).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}

for (const [kind, label, phases] of [
  ["777red", "Reduction", [/^Ghép tâm/, /^Ghép cạnh/, /^PLL/]],
  ["777yau", "Yau", [/^Ghép hai tâm đối diện/, /^Ghép tám cạnh còn lại/, /^PLL/]],
  ["777hoya", "Hoya", [/^Ghép bốn tâm/, /^Ghép tám cạnh còn lại/, /^PLL/]],
  ["777bld", "BLD", [/^Wing/, /^Cạnh giữa/, /^Góc/, /^Tâm/]],
] as const) {
  test(`7×7 ${label}: link mẫu tự giải theo các giai đoạn`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(String(error).slice(0, 200)));
    await anonymous(page);
    await page.goto(`/learn/solve?k=${kind}&s=${encodeURIComponent("R U R' F2 Rw U2 Fw' D L2 Uw B' 3Rw2 U F' 3Uw D2 Lw' B2 R2 U' 2L F2 3Fw 3Lw' Dw2 3Bw")}`);
    const solution = page.getByRole("region", { name: "Lời giải" });
    await expect(solution).toBeVisible({ timeout: 240_000 });
    for (const phase of phases) await expect(solution.getByRole("heading", { name: phase }).first()).toBeVisible();
    await expect(page.getByRole("alert")).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}
