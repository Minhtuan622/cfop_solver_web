import { blockedPoints, expect, focusInfo, history, mouseContext, note, openTimer, solvesOf, test, touchContext, type Page } from "./h";

const H = "cfop-solve-history-v1";
const strip = (page: Page) => page.locator("li[data-solve] button");
const list48 = Array.from({ length: 48 }, (_, i) => ({ ms: i % 7 === 3 ? 754_320 : 12_000 + i * 137, penalty: i % 5 === 2 ? "DNF" : i % 9 === 4 ? "+2" : "none" }));

async function check(page: Page, at: string) {
  const count = await strip(page).count();
  expect(count, at).toBeGreaterThan(0);
  const more = page.getByRole("button", { name: "Xem thêm", exact: true });
  await strip(page).first().scrollIntoViewIfNeeded(); await page.waitForTimeout(100);
  const targets = [...(await strip(page).all()), ...((await more.count()) ? [more] : [])];
  if (count < 10) await expect(more, `${at}: thiếu lối tới đủ danh sách`).toBeVisible();
  for (const target of targets) expect(await blockedPoints(target, 4), `${at}: ${await target.getAttribute("aria-label")}`).toEqual([]);
  // Đi hai chiều bằng phím, đích nào cũng nhìn thấy; rời dải thì lượt mới nhất vẫn ở đó.
  await strip(page).first().focus();
  for (let i = 1; i < targets.length; i += 1) { await page.keyboard.press("Tab"); expect((await focusInfo(page)).hit, `${at} Tab ${i}`).toBe(true); }
  for (let i = 1; i < targets.length; i += 1) { await page.keyboard.press("Shift+Tab"); expect((await focusInfo(page)).hit, `${at} Shift+Tab ${i}`).toBe(true); }
  await expect(strip(page).first()).toBeFocused();
  await targets.at(-1)!.focus(); await page.keyboard.press("Tab");
  expect(await blockedPoints(strip(page).first(), 4), `${at}: lượt mới nhất sau khi rời dải`).toEqual([]);
  return count;
}

for (const touch of [false, true])
  test(`T06-1 | 48 lượt, ${touch ? "cảm ứng" : "chuột"}: mọi nút trong dải thấy và bấm được, Tab hai chiều, luôn tìm lại lượt mới nhất (1023–1920)`, async ({ browser, browserName }) => {
    test.setTimeout(240_000);
    const shown: Record<string, number> = {};
    const context = touch ? await touchContext(browser, [1024, 768], browserName) : await mouseContext(browser, [1024, 768]);
    const page = await context.newPage();
    await openTimer(page, { [H]: history(list48) }, { clock: false });
    for (const [width, height] of [[1024, 768], [1025, 768], [1280, 720], [1440, 900], [1920, 1080], [1024, 768]] as const) {
      await page.setViewportSize({ width, height }); await page.waitForTimeout(250);
      shown[`${width}×${height}`] = await check(page, `${width}×${height}`);
    }
    // 1023: dải vuốt ngang, focus phải tự đưa nút vào tầm nhìn.
    await page.setViewportSize({ width: 1023, height: 768 }); await page.waitForTimeout(250);
    await strip(page).first().focus();
    for (let i = 1; i < (await strip(page).count()); i += 1) { await page.keyboard.press("Tab"); await expect.poll(async () => (await focusInfo(page)).hit, { message: `1023 Tab ${i}`, timeout: 2000 }).toBe(true); }
    await page.keyboard.press("Tab"); await page.waitForTimeout(200);
    expect(await blockedPoints(strip(page).first(), 4)).toEqual([]);
    note("số lượt hiện trong dải", shown);
    await context.close();
  });

test("T06-2 | Xem thêm mở được đủ cả 48 lượt", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await openTimer(page, { [H]: history(list48) }, { clock: false });
  await page.getByRole("button", { name: "Xem thêm", exact: true }).click();
  const sheet = page.getByRole("dialog", { name: "Lượt gần đây" });
  while (await sheet.getByRole("button", { name: "Xem thêm" }).count()) await sheet.getByRole("button", { name: "Xem thêm" }).click();
  await expect(sheet.getByRole("listitem")).toHaveCount(48);
  await sheet.getByRole("listitem").last().getByRole("button").first().scrollIntoViewIfNeeded();
  await sheet.getByRole("listitem").last().getByRole("button").first().click();
  await expect(page.getByRole("dialog", { name: "Chỉnh sửa lượt" })).toBeVisible();
});

test("T06-3 | Đổi phông, ghi thêm lượt, sửa và xóa một lượt giữa dải", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await openTimer(page, { [H]: history(list48) }, { clock: false });
  for (const style of ["pixel", "editorial", "stackmat", "paper"]) {
    await page.evaluate(value => { localStorage.setItem("cfop-ui-style", value); }, style);
    await page.reload(); await expect(strip(page).first()).toBeVisible(); await page.evaluate(() => document.fonts.ready.then(() => undefined)); await page.waitForTimeout(400);
    await check(page, style);
  }
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  await page.keyboard.press("Space"); await page.waitForTimeout(600); await page.keyboard.press("Space");
  await expect.poll(async () => (await solvesOf(page)).length).toBe(49);
  await page.waitForTimeout(400);
  await expect(strip(page).first()).toHaveAttribute("aria-label", /mới nhất$/);
  await check(page, "sau khi ghi thêm");
  const middle = strip(page).nth(2);
  const name = await middle.getAttribute("aria-label");
  await middle.click();
  await page.getByRole("dialog").getByRole("button", { name: "Xóa lượt giải" }).click();
  await expect.poll(async () => (await solvesOf(page)).length).toBe(48);
  await expect(page.getByRole("button", { name: name!, exact: true })).toHaveCount(0);
  await check(page, "sau khi xóa");
  await strip(page).nth(1).click();
  const dialog = page.getByRole("dialog");
  await dialog.locator("input[type=number]").fill("654.32");
  await dialog.getByRole("button", { name: "Lưu thay đổi", exact: true }).click();
  await expect.poll(async () => (await solvesOf(page))[1].elapsedMs).toBe(654_320);
  await check(page, "sau khi sửa");
});
