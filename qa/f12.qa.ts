import { ME, blockedPoints, expect, focusInfo, history, mock, mouseContext, note, store, test, touchContext, type Page } from "./h";

const custom = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem("cfop-nav-custom") ?? "null"));
const openEditor = async (page: Page) => {
  await page.goto("/settings?group=appearance");
  const opener = page.getByRole("main").getByRole("button", { name: /Mục trên thanh điều hướng|Tùy chỉnh/ }).first();
  await expect(opener).toBeVisible(); await opener.focus(); await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog"); await expect(dialog).toBeVisible(); return dialog;
};
const inside = async (page: Page, at: string) => { const now = await focusInfo(page); expect(now.inDialog, `${at}: focus ở ${now.tag} ${now.name}`).toBe(true); expect(now.visible, at).toBe(true); return now.name; };
const press = async (page: Page, name: string | RegExp) => { const button = page.getByRole("dialog").getByRole("button", { name, exact: typeof name === "string" }).first(); await button.focus(); await page.keyboard.press("Enter"); await page.waitForTimeout(120); };

for (const [width, height, style] of [[320, 568, "classic"], [390, 844, "classic"], [390, 844, "center"], [390, 844, "side"], [568, 320, "classic"]] as const)
  test(`F12-1 | Điện thoại ${width}×${height} kiểu ${style}: dời, bỏ, thêm, về mặc định bằng phím giữ focus trong hộp; tải lại vẫn đúng`, async ({ browser, browserName }) => {
    const context = await touchContext(browser, [width, height], browserName); const page = await context.newPage();
    await mock(page, null); await store(page, { "cfop-nav-style": style });
    let dialog = await openEditor(page); const names: Record<string, string> = {};
    await press(page, "Đưa Trang chủ xuống"); names["sau khi đưa xuống"] = await inside(page, "đưa xuống"); expect(names["sau khi đưa xuống"]).toContain("Trang chủ");
    await press(page, "Bỏ Cộng đồng"); names["sau khi bỏ"] = await inside(page, "bỏ"); expect(names["sau khi bỏ"]).toMatch(/^Bỏ /);
    await press(page, /Ghép tranh/); names["sau khi thêm"] = await inside(page, "thêm"); expect(names["sau khi thêm"]).toContain("Ghép tranh");
    await expect(dialog.getByText(/Đủ 4 mục rồi/)).toBeVisible();
    const saved = await custom(page); expect(saved.tabs).toHaveLength(4); expect(saved.tabs).toContain("/mosaic");
    await page.keyboard.press("Tab"); await inside(page, "Tab"); await page.keyboard.press("Shift+Tab"); await inside(page, "Shift+Tab");
    await page.keyboard.press("Escape"); await expect(dialog).toHaveCount(0); expect((await focusInfo(page)).tag).toBe("BUTTON");
    dialog = await openEditor(page); expect((await custom(page)).tabs).toEqual(saved.tabs);
    await press(page, "Về mặc định"); names["sau khi về mặc định"] = await inside(page, "đặt lại"); expect((await custom(page))?.tabs ?? null).toBeNull();
    await expect(dialog.getByRole("status").filter({ hasText: "Đã về mặc định" })).toHaveCount(1);
    note("focus", names); await context.close();
  });

test("F12-2 | Từ 1 tới 4 mục: luôn còn nút Thêm, mục nào cũng bấm được, còn một mục thì giải thích vì sao không bỏ được", async ({ browser, browserName }) => {
  const context = await touchContext(browser, [320, 568], browserName); const page = await context.newPage();
  await mock(page, ME); await store(page, {}); const dialog = await openEditor(page);
  for (const left of [3, 2, 1]) {
    await press(page, /^Bỏ /); await inside(page, `còn ${left}`); expect((await custom(page)).tabs).toHaveLength(left);
  }
  await expect(dialog.getByText("Thanh cần giữ ít nhất một mục.")).toBeVisible(); await expect(dialog.getByRole("button", { name: /^Bỏ / })).toBeDisabled();
  await page.keyboard.press("Escape");
  const nav = page.getByRole("navigation", { name: "Điều hướng chính" });
  for (const count of [1, 2, 3, 4]) {
    await page.evaluate(tabs => { localStorage.setItem("cfop-nav-custom", JSON.stringify({ hidden: [], pinned: [], tabs })); }, ["/timer", "/", "/history", "/mosaic"].slice(0, count));
    await page.goto("/timer"); await expect(nav.getByRole("link").nth(count - 1)).toBeVisible(); const targets = [...(await nav.getByRole("link").all()), nav.getByRole("button", { name: /^Thêm/ })]; expect(targets).toHaveLength(count + 1);
    for (const target of targets) expect(await blockedPoints(target), `${count} mục`).toEqual([]);
    await expect(nav.locator("[aria-current=page]")).toHaveCount(1);
  }
  await context.close();
});

test("F12-3 | Màn lớn: tối đa 3 ghim, ẩn Cộng đồng và Tin nhắn, số chưa đọc vẫn có chỗ, mục đã ẩn vẫn tìm được; đặt lại không xóa phần điện thoại", async ({ browser }) => {
  const context = await mouseContext(browser, [1366, 768]); const page = await context.newPage();
  await mock(page, ME, { "chat.unreadCount": 5, "notifications.unreadCount": 2 });
  await store(page, { "cfop-nav-custom": JSON.stringify({ hidden: [], pinned: [], tabs: ["/timer", "/history"] }) });
  let dialog = await openEditor(page);
  for (const name of ["Công thức", "Video", "Coach"]) await press(page, new RegExp(`^${name}$`)).catch(() => undefined);
  for (let i = 0; i < 6 && ((await custom(page))?.pinned.length ?? 0) < 3; i += 1) { const free = dialog.locator("button[data-page][aria-pressed=false]:not([disabled])").first(); await free.focus(); await page.keyboard.press("Enter"); await page.waitForTimeout(80); }
  expect((await custom(page)).pinned).toHaveLength(3); await expect(dialog.getByText(/Đã ghim đủ 3 trang/)).toBeVisible(); await expect(dialog.locator("button[data-page][aria-pressed=false]:not([disabled])")).toHaveCount(0);
  await inside(page, "sau ghim thứ ba");
  for (const name of ["Cộng đồng", "Nút Tin nhắn"]) { const item = dialog.getByRole("switch", { name }); await item.focus(); await page.keyboard.press("Space"); await expect(item).toHaveAttribute("aria-checked", "false"); await expect(item).toBeFocused(); }
  await page.keyboard.press("Escape"); await expect(dialog).toHaveCount(0);
  const nav = page.locator("[data-app-nav]").first(); await expect(nav.getByRole("link", { name: "Cộng đồng", exact: true })).toHaveCount(0);
  const unread = await nav.innerText(); note("thanh khi đã ẩn", unread.replace(/\s+/g, " "));
  await nav.getByRole("button", { name: /Tìm tính năng/ }).first().click(); await page.getByRole("dialog").getByRole("searchbox").or(page.getByRole("dialog").getByRole("textbox")).first().fill("cong dong"); await expect(page.getByRole("dialog").getByRole("link", { name: /Cộng đồng|Bảng tin/ }).first()).toBeVisible(); await page.keyboard.press("Escape");
  dialog = await openEditor(page); await press(page, "Về mặc định"); await inside(page, "đặt lại"); expect(await custom(page)).toEqual({ hidden: [], pinned: [], tabs: ["/timer", "/history"] });
  await context.close();
});

for (const [name, from, to] of [["điện thoại xoay", [390, 844], [844, 390]], ["điện thoại sang máy tính bảng", [390, 844], [820, 1180]], ["máy tính bảng về điện thoại", [820, 1180], [390, 844]]] as const)
  test(`F12-4 | ${name} khi bảng đang mở: Tab vẫn trong hộp, Esc trả về chỗ mở hợp lệ, không mất lựa chọn`, async ({ browser, browserName }) => {
    const context = await touchContext(browser, from, browserName); const page = await context.newPage();
    await mock(page, null); await store(page, { "cfop-nav-custom": JSON.stringify({ hidden: [], pinned: ["/video"], tabs: ["/timer", "/history", "/"] }) });
    const dialog = await openEditor(page); const before = await custom(page);
    await page.setViewportSize({ width: to[0], height: to[1] }); await page.waitForTimeout(400);
    await expect(page.getByRole("dialog")).toHaveCount(1); await page.keyboard.press("Tab"); await inside(page, "sau xoay"); await page.keyboard.press("Shift+Tab"); await inside(page, "sau xoay, lùi");
    await page.keyboard.press("Escape"); await expect(dialog).toHaveCount(0); const back = await focusInfo(page); note("focus sau Esc", back); expect(back.tag).not.toBe("BODY"); expect(back.visible).toBe(true);
    expect(await custom(page)).toEqual(before); await context.close();
  });

test("F12-5 | Trang con thuộc nhóm cha: chỉ một mục sáng, đúng ngữ cảnh, ở ba kiểu thanh và điện thoại", async ({ browser, browserName }) => {
  test.setTimeout(180_000); const table: Record<string, string[]> = {}; const bad: string[] = [];
  for (const [touch, width, height] of [[true, 390, 844], [true, 820, 1180], [false, 1366, 768]] as const)
    for (const style of ["classic", "center", "side"] as const) {
      const context = touch ? await touchContext(browser, [width, height], browserName) : await mouseContext(browser, [width, height]); const page = await context.newPage();
      await mock(page, ME); await store(page, { "cfop-nav-style": style, "cfop-nav-custom": JSON.stringify({ hidden: [], pinned: ["/learn/catalog", "/rooms", "/video"], tabs: null }) });
      for (const path of ["/", "/learn/catalog", "/learn/review", "/rooms", "/video", "/community/friends", "/history", "/wca"]) {
        await page.goto(path, { waitUntil: "domcontentloaded" }).catch(async () => { await page.waitForTimeout(1500); await page.goto(path); }); await page.waitForTimeout(600);
        const now = await page.locator("[data-app-nav] [aria-current], [data-bottom-tabbar] [aria-current]").evaluateAll(nodes => nodes.filter(node => (node as HTMLElement).offsetWidth > 0).map(node => (node.getAttribute("aria-label") || node.textContent || "").trim()));
        table[`${width} ${style} ${path}`] = now; if (now.length > 1) bad.push(`${width} ${style} ${path}: ${now.join(" + ")}`);
      }
      await context.close();
    }
  note("mục đang sáng", table); expect(bad).toEqual([]);
});
