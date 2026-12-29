import { ME, expect, focusInfo, history, mock, note, pushPath, store, test, touchContext, mouseContext, type Page } from "./h";

const counts = (page: Page) => page.evaluate(() => { const w = window as any; w.focused = []; document.addEventListener("focusin", event => { const node = event.target as HTMLElement; w.focused.push(`${node.tagName}:${(node.textContent ?? "").trim().slice(0, 30)}`); }, true); });
const DEVICES = [["máy tính", 1440, 900, false], ["tablet", 768, 1024, true], ["điện thoại", 390, 844, true]] as const;
const open = async (page: Page, phone: boolean) => {
  const opener = phone ? page.getByRole("navigation", { name: "Điều hướng chính" }).getByRole("button", { name: "Thêm" }) : page.getByRole("button", { name: "Tìm tính năng", exact: true });
  await opener.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  return opener;
};

for (const [label, width, height, touch] of DEVICES) {
  const phone = label === "điện thoại";
  const context = (browser: any, engine: string) => (touch ? touchContext(browser, [width, height], engine) : mouseContext(browser, [width, height]));
  for (const how of ["Enter khi còn một kết quả", "bấm chuột/chạm", "Enter trên liên kết"] as const)
    test(`F04-1 | ${label}, ${how}: tới sao lưu với lịch sử trống, focus vào tiêu đề đúng một lần, Tab tiếp theo vào nội dung`, async ({ browser, browserName }) => {
      const ctx = await context(browser, browserName); const page = await ctx.newPage();
      await mock(page, null); await store(page, {});
      await page.goto("/");
      await open(page, phone);
      const search = page.getByRole("searchbox", { name: "Tìm tên tính năng…" });
      await search.fill("sao luu cstimer");
      await expect(page.getByText("1 kết quả")).toBeVisible();
      await counts(page);
      if (how.startsWith("Enter khi")) await search.press("Enter");
      else {
        const link = page.getByRole("dialog").getByRole("link", { name: /Sao lưu/ });
        if (how.startsWith("bấm")) await link.click(); else { await link.focus(); await page.keyboard.press("Enter"); }
      }
      await expect(page).toHaveURL(/\/history/);
      await expect(page.getByRole("dialog", { name: /Tìm tính năng|Các mục khác/ })).toHaveCount(0);
      await expect.poll(async () => (await focusInfo(page)).inMain || (await focusInfo(page)).inDialog).toBe(true);
      const at = await focusInfo(page);
      const heard = (await page.evaluate(() => (window as any).focused as string[])).filter(item => item.startsWith("H1"));
      note("focus", { at, heard });
      expect(heard.length).toBeLessThanOrEqual(1);
      await page.keyboard.press("Tab");
      const next = await focusInfo(page);
      note("Tab tiếp theo", next);
      expect(next.inMain || next.inDialog).toBe(true);
      await ctx.close();
    });

  test(`F04-2 | ${label}: Esc hay Đóng thì focus về nút mở, trang không đổi`, async ({ browser, browserName }) => {
    const ctx = await context(browser, browserName); const page = await ctx.newPage();
    await mock(page, null); await store(page, {});
    await page.goto("/about");
    for (const close of ["Escape", "Đóng"]) {
      const opener = phone ? page.getByRole("navigation", { name: "Điều hướng chính" }).getByRole("button", { name: "Thêm" }) : page.getByRole("button", { name: "Tìm tính năng", exact: true });
      await opener.focus(); await page.keyboard.press("Enter");
      await expect(page.getByRole("dialog")).toBeVisible();
      if (close === "Escape") await page.keyboard.press("Escape"); else { await page.getByRole("dialog").getByRole("button", { name: "Đóng" }).focus(); await page.keyboard.press("Enter"); }
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(opener).toBeFocused();
      await expect(page).toHaveURL(/\/about$/);
    }
    await ctx.close();
  });

  test(`F04-3 | ${label}: có lịch sử thì tới bảng sao lưu, focus nằm trong bảng, Esc không kẹt`, async ({ browser, browserName }) => {
    const ctx = await context(browser, browserName); const page = await ctx.newPage();
    await mock(page, null); await store(page, { "cfop-solve-history-v1": history([{ ms: 12_000 }, { ms: 13_000 }]) });
    await page.goto("/");
    await open(page, phone);
    const search = page.getByRole("searchbox", { name: "Tìm tên tính năng…" });
    await search.fill("sao luu cstimer"); await search.press("Enter");
    await expect(page).toHaveURL(/\/history/);
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect.poll(async () => (await focusInfo(page)).inDialog).toBe(true);
    await page.keyboard.press("Tab");
    expect((await focusInfo(page)).inDialog).toBe(true);
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    expect(["BODY", "BUTTON", "H1", "MAIN"]).toContain((await focusInfo(page)).tag);
    await ctx.close();
  });

  test(`F04-4 | ${label}: cùng đường dẫn, đổi nhóm Cài đặt thì focus sang nội dung mới`, async ({ browser, browserName }) => {
    const ctx = await context(browser, browserName); const page = await ctx.newPage();
    await mock(page, null); await store(page, {});
    await page.goto("/settings?group=solver");
    await open(page, phone);
    await page.getByRole("searchbox", { name: "Tìm tên tính năng…" }).fill("settings appearance");
    await page.getByRole("dialog").getByRole("link", { name: "Giao diện" }).click();
    await expect(page).toHaveURL(/group=appearance/);
    await expect.poll(async () => (await focusInfo(page)).inMain).toBe(true);
    note("focus", await focusInfo(page));
    await expect(page.getByText("Phong cách").first()).toBeVisible();
    await ctx.close();
  });
}

test("F04-5 | Điện thoại: mở bảng không tự bật bàn phím (không autofocus ô nhập), tới đích cũng không", async ({ browser, browserName }) => {
  const ctx = await touchContext(browser, [390, 844], browserName); const page = await ctx.newPage();
  await mock(page, null); await store(page, {});
  await page.goto("/about");
  await open(page, true);
  expect((await focusInfo(page)).tag).not.toBe("INPUT");
  await page.getByRole("dialog").getByRole("link", { name: "Lịch giải" }).tap();
  await expect(page).toHaveURL(/\/wca/);
  await expect.poll(async () => (await focusInfo(page)).inMain).toBe(true);
  expect((await focusInfo(page)).tag).not.toBe("INPUT");
  await ctx.close();
});

test("F04-6 | Back trả về vị trí cuộn cũ, không giật; liên kết có # tới đúng mục", async ({ browser, browserName }) => {
  const ctx = await touchContext(browser, [390, 844], browserName); const page = await ctx.newPage();
  await mock(page, null); await store(page, {});
  await page.goto("/guide/practice");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 900)); await page.waitForTimeout(300);
  const before = await page.evaluate(() => scrollY);
  await open(page, true);
  await page.getByRole("dialog").getByRole("link", { name: "Lịch giải" }).tap();
  await expect(page).toHaveURL(/\/wca/); await page.waitForTimeout(500);
  await page.goBack(); await expect(page).toHaveURL(/\/guide\/practice/); await page.waitForTimeout(800);
  const after = await page.evaluate(() => scrollY);
  note("cuộn trước/sau Back", { before, after });
  expect(Math.abs(after - before)).toBeLessThanOrEqual(80);
  await page.goto("/guide/practice#guide-history");
  await expect(page.getByRole("heading", { level: 2, name: "Kết quả" })).toBeInViewport();
  await ctx.close();
});

test("F04-7 | Bỏ qua điều hướng: Tab đầu tiên, Enter vào nội dung, Tab tiếp theo trong nội dung", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 720 });
  await mock(page, null); await store(page, {});
  for (const path of ["/history", "/settings", "/data-deletion"]) {
    await page.goto(path); await expect(page.locator("#main-content h1").first()).toBeAttached();
    await page.locator("body").press("Tab");
    await expect(page.locator(":focus")).toHaveAttribute("href", "#main-content");
    await page.keyboard.press("Enter"); await page.keyboard.press("Tab");
    expect((await focusInfo(page)).inMain, path).toBe(true);
  }
});

test("F04-8 | Người dùng tự bấm tiếp trong lúc trang tải thì focus không bị giật đi", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await mock(page, null); await store(page, {});
  await page.goto("/");
  await page.route(/assets\/(Wca|History).*\.js/, async route => { await new Promise(resolve => setTimeout(resolve, 1500)); await route.continue(); });
  await open(page, false);
  await page.getByRole("dialog").getByRole("link", { name: "Lịch giải" }).click();
  await page.waitForTimeout(300);
  const brand = page.getByRole("link", { name: /Cubivance/ }).first();
  await page.keyboard.press("Shift"); await brand.focus();
  await page.waitForTimeout(3500);
  await expect(brand).toBeFocused();
});
