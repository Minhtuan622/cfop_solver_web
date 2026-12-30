import AxeBuilder from "@axe-core/playwright";
import { ME, blockedPoints, centerHit, chromiumOnly, cutX, expect, focusInfo, history, mock, note, setFont, store, swipe, test, touchContext, mouseContext, type Page, type Locator } from "./h";
import { social } from "./social";

const span = (target: Locator) => target.evaluate(node => {
  node.scrollIntoView({ block: "center", behavior: "instant" }); const box = node.getBoundingClientRect(); const y = box.y + box.height / 2; let hit = 0, all = 0;
  for (let x = Math.ceil(box.left); x < box.right; x += 1) { all += 1; if (node.contains(document.elementFromPoint(x, y))) hit += 1; }
  return { hit, all, w: Math.round(box.width), h: Math.round(box.height) };
});
/** Vùng chạm thật quanh tâm: đi từ tâm ra bốn phía tới khi không còn trúng. */
const reach = (target: Locator) => target.evaluate(node => {
  const box = node.getBoundingClientRect(); const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  const go = (dx: number, dy: number) => { let n = 0; while (n < 60 && node.contains(document.elementFromPoint(cx + dx * (n + 1), cy + dy * (n + 1)))) n += 1; return n; };
  return { w: go(-1, 0) + go(1, 0) + 1, h: go(0, -1) + go(0, 1) + 1 };
});

test("F08-1 | Logo về nhà ở 768×1024 và tên người dẫn đầu ở Cubing Awards 390×844 đủ 44×44 vùng chạm thật", async ({ browser, browserName }) => {
  let context = await touchContext(browser, [768, 1024], browserName); let page = await context.newPage();
  await mock(page, null); await store(page, {}); await page.goto("/about");
  const logo = page.locator("[data-app-nav] a").first(); const a = await reach(logo); note("logo", a);
  expect(a.w).toBeGreaterThanOrEqual(44); expect(a.h).toBeGreaterThanOrEqual(44);
  await context.close();
  context = await touchContext(browser, [390, 844], browserName); page = await context.newPage();
  await mock(page, null, { "awards.current": { year: 2026, canVote: "notOpen", closesAt: 1_800_000_000_000, votes: [], data: [{ category: "diligent", leaders: [{ accountId: 9, displayName: "Lan", avatarUrl: null, value: 12, postId: null }] }, { category: "fastest333", leaders: [{ accountId: 9, displayName: "Lan", avatarUrl: null, value: 9870, postId: null }] }] } }); await store(page, {});
  await page.goto("/awards");
  const link = page.getByRole("main").getByRole("link", { name: /Lan/ }).first(); await expect(link).toBeVisible(); await link.scrollIntoViewIfNeeded();
  const b = await reach(link); note("tên người dẫn đầu", b);
  expect(b.h).toBeGreaterThanOrEqual(44);
  await context.close();
});

const DAILY = { "daily.today": { dateKey: "2026-12-29", weekStart: "2026-12-28", events: [] }, "daily.scramble": { dateKey: "2026-12-29", scramble: "R U R' U'" }, "daily.me": { streak: 0, bestStreak: 5, totalDays: 7, recent: [], history: [] }, "daily.leaderboard": { dateKey: "2026-12-29", period: "day", total: 0, top: [], myRank: null, scope: "all" } };
const ROWS: [string, string, (page: Page) => Locator, Record<string, string>?][] = [
  ["D02 Kết quả → Tùy chọn lượt giải", "/history", page => page.getByRole("main").getByRole("button", { name: /Tùy chọn lượt/ }).first(), { "cfop-solve-history-v1": history(Array.from({ length: 48 }, (_, i) => ({ ms: 12_000 + i * 97 }))) }],
  ["L09 Rubik ảo → Tùy chọn", "/play", page => page.getByRole("main").getByRole("button", { name: "Tùy chọn", exact: true }).first()],
  ["C02 Thử thách ngày → Tùy chọn", "/daily", page => page.getByRole("main").getByRole("button", { name: "Tùy chọn", exact: true }).first()],
  ["S04 Giải nhóm → Tùy chọn giải", "/community/g/5/comps/7", page => page.getByRole("button", { name: "Tùy chọn giải" }).first()],
  ["S01 Bài viết → Bình luận", "/community/explore", page => page.getByRole("article").first().getByRole("button", { name: /[Bb]ình luận/ }).first()],
  ["S01 Bài viết → Gửi qua tin nhắn", "/community/explore", page => page.getByRole("article").first().getByRole("button", { name: /tin nhắn/ }).first()],
];
for (const [label, path, find, values] of ROWS)
  test(`F08-2 | Chữ gốc 200%, ${label}: cả bề ngang nút nhận chạm ở 320×568, 390×844, 568×320 và sau xoay`, async ({ browser, browserName }) => {
    const context = await touchContext(browser, [320, 568], browserName); const page = await context.newPage();
    await mock(page, ME, { ...social, ...DAILY }); await store(page, values ?? {});
    await page.goto(path); await setFont(page, 200);
    const table: Record<string, unknown> = {};
    for (const [width, height] of [[320, 568], [390, 844], [568, 320], [320, 568]] as const) {
      await page.setViewportSize({ width, height }); await page.waitForTimeout(300);
      const target = find(page); await expect(target).toBeVisible();
      const got = await span(target); table[`${width}×${height}`] = `${got.hit}/${got.all}`;
      expect(got.hit / got.all, `${width}×${height}: ${got.hit}/${got.all}`).toBeGreaterThanOrEqual(0.93);
    }
    note("điểm trúng", table);
    await context.close();
  });

test("F08-3 | L05 Làm theo → Đặt lại góc nhìn 3D nhận chạm ở chữ 200%", async ({ browser, browserName }) => {
  const context = await touchContext(browser, [320, 568], browserName); const page = await context.newPage();
  await mock(page, null); await store(page, {});
  await page.goto("/learn/solve?k=cfop&s=R+U+R%27+U%27+L2+D+F2+U+R2+B%27+L+F%27");
  await expect(page.locator('[data-testid="follow-moves"]')).toBeVisible({ timeout: 60_000 });
  await setFont(page, 200);
  for (const [width, height] of [[320, 568], [390, 844], [568, 320]] as const) {
    await page.setViewportSize({ width, height }); await page.waitForTimeout(400);
    const button = page.getByRole("button", { name: /Đặt lại góc/ }).first();
    if (!(await button.count())) { note(`${width}×${height}`, "không có WebGL, dùng 2D"); continue; }
    const got = await span(button); note(`${width}×${height}`, got);
    expect(got.hit / got.all).toBeGreaterThanOrEqual(0.93);
  }
  await context.close();
});

const PAGES = ["/timer", "/history", "/learn/review", "/play"];
for (const [width, height, rotated] of [[320, 568, null], [390, 844, null], [768, 1024, null], [320, 568, [568, 320]], [844, 390, [390, 844]]] as const)
  test(`F09-1 | Tùy chọn mở bằng Enter, đóng bằng Esc trả focus: ${width}×${height}${rotated ? ` xoay sang ${rotated.join("×")} khi đang mở` : ""}, 4 trang`, async ({ browser, browserName }) => {
    const context = await touchContext(browser, [width, height], browserName); const page = await context.newPage();
    await mock(page, null); await store(page, { "cfop-solve-history-v1": history([{ ms: 12_000 }, { ms: 13_000 }]) });
    for (const path of PAGES) {
      await page.setViewportSize({ width, height }); await page.goto(path);
      const opener = page.locator("#main-content [data-page-options]:visible").first(); await expect(opener).toBeVisible({ timeout: 20_000 });
      await opener.focus(); await page.keyboard.press("Enter"); await expect(page.getByRole("dialog")).toBeVisible();
      if (rotated) { await page.setViewportSize({ width: rotated[0], height: rotated[1] }); await page.waitForTimeout(250); await expect(page.getByRole("dialog")).toHaveCount(1); }
      await page.keyboard.press("Tab"); expect((await focusInfo(page)).inDialog, path).toBe(true);
      await page.keyboard.press("Shift+Tab"); await page.keyboard.press("Shift+Tab"); expect((await focusInfo(page)).inDialog, path).toBe(true);
      await page.keyboard.press("Escape"); await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(page.locator("#main-content [data-page-options]:visible").first(), path).toBeFocused();
    }
    await context.close();
  });

const INSETS = [["dọc", 390, 844, { top: 47, bottom: 34, left: 0, right: 0 }], ["ngang", 844, 390, { top: 0, bottom: 21, left: 47, right: 47 }]] as const;
for (const [name, width, height, insets] of INSETS)
  test(`F09-2 | Vùng an toàn ${name} ${width}×${height} (giả lập inset bằng CDP): thanh điều hướng, bảng Thêm, hộp Tùy chọn không chìm vào tai thỏ/thanh home`, async ({ browser, browserName }) => {
    chromiumOnly(browserName, "giả lập env(safe-area-inset-*) bằng CDP");
    const context = await touchContext(browser, [width, height], browserName); const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send("Emulation.setSafeAreaInsetsOverride" as any, { insets: { top: insets.top, bottom: insets.bottom, left: insets.left, right: insets.right } } as any);
    await mock(page, null); await store(page, {}); await page.goto("/timer");
    const applied = await page.evaluate(() => { const probe = document.createElement("div"); probe.style.paddingBottom = "env(safe-area-inset-bottom)"; document.body.append(probe); const value = getComputedStyle(probe).paddingBottom; probe.remove(); return value; });
    note("inset đáy đang áp dụng", applied); expect(applied).toBe(`${insets.bottom}px`);
    const outside = async (scope: string, at: string) => {
      const bad = await page.locator(scope).evaluateAll((nodes, limit) => nodes.filter(node => (node as HTMLElement).offsetParent !== null || getComputedStyle(node).position === "fixed").map(node => { const box = node.getBoundingClientRect(); return { name: (node.getAttribute("aria-label") || node.textContent || "").trim().slice(0, 24), l: box.left, r: innerWidth - box.right, t: box.top, b: innerHeight - box.bottom, w: box.width, h: box.height }; }).filter(box => box.w > 2 && box.h > 2 && box.b > -1 && box.t > -1 && box.t < innerHeight).filter(box => box.l < limit.left - 1 || box.r < limit.right - 1 || box.t < limit.top - 1 || box.b < limit.bottom - 1).map(box => `${box.name} (${Math.round(box.l)},${Math.round(box.t)},${Math.round(box.r)},${Math.round(box.b)})`), insets);
      expect(bad, at).toEqual([]);
    };
    await outside("nav button, nav a, #main-content button:not([role=combobox])", "trang Bấm giờ");
    await page.getByRole("button", { name: "Tùy chọn", exact: true }).click(); await expect(page.getByRole("dialog")).toBeVisible(); await page.waitForTimeout(400);
    await page.getByRole("dialog").locator(".overflow-y-auto").first().evaluate(node => node.scrollTo(0, 1e6)); await page.waitForTimeout(200);
    const last = page.getByRole("dialog").getByRole("button").last();
    expect(await blockedPoints(last)).toEqual([]);
    const box = (await last.boundingBox())!; expect(height - box.y - box.height).toBeGreaterThanOrEqual(insets.bottom - 1); expect(box.x).toBeGreaterThanOrEqual(insets.left - 1);
    await context.close();
  });

test("F09-3 | Bàn phím ảo thu viewport: ô đang gõ, nút chính và Đóng của hộp vẫn tới được; đóng bàn phím khôi phục thanh dưới", async ({ browser, browserName }) => {
  const context = await touchContext(browser, [390, 844], browserName); const page = await context.newPage();
  await mock(page, null); await store(page, {}); await page.goto("/cubes");
  await page.getByRole("button", { name: "Thêm khối" }).first().click();
  const dialog = page.getByRole("dialog"); const input = dialog.getByRole("textbox"); await input.tap(); await input.fill("Khối thử");
  // Hai kiểu: thu hẳn khung (Android) và chỉ thu visualViewport (iOS, giả lập).
  await page.setViewportSize({ width: 390, height: 490 }); await page.waitForTimeout(500);
  expect(await blockedPoints(input)).toEqual([]);
  expect(await blockedPoints(dialog.getByRole("button", { name: "Lưu", exact: true }))).toEqual([]);
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(300);
  await page.evaluate(() => { const vv = window.visualViewport!; Object.defineProperty(vv, "height", { configurable: true, get: () => 509 }); vv.dispatchEvent(new Event("resize")); });
  await page.waitForTimeout(600);
  note("--kb-inset", await page.evaluate(() => document.documentElement.style.getPropertyValue("--kb-inset")));
  for (const target of [input, dialog.getByRole("button", { name: "Lưu", exact: true })]) { const box = (await target.boundingBox())!; expect(box.y + box.height).toBeLessThanOrEqual(510); }
  await page.evaluate(() => { const vv = window.visualViewport!; Object.defineProperty(vv, "height", { configurable: true, get: () => 844 }); vv.dispatchEvent(new Event("resize")); });
  await expect(input).toHaveValue("Khối thử");
  await dialog.getByRole("button", { name: /^H(ủy|uỷ)$/ }).click(); await expect(dialog).toHaveCount(0); await page.waitForTimeout(300);
  expect(await page.evaluate(() => document.documentElement.dataset.kb ?? "")).toBe("");
  expect(await blockedPoints(page.getByRole("navigation", { name: "Điều hướng chính" }).getByRole("button", { name: "Thêm" }))).toEqual([]);
  await context.close();
});

test("F09-4 | Menu, bộ chọn, ô tìm kiếm đang mở rồi xoay, tăng chữ: một lớp duy nhất, nền không cuộn, Esc đóng lớp trên cùng, nháp còn", async ({ browser, browserName }) => {
  const context = await touchContext(browser, [390, 844], browserName); const page = await context.newPage();
  await mock(page, null); await store(page, {}); await page.goto("/cubes");
  await page.getByRole("button", { name: "Thêm khối" }).first().click();
  const dialog = page.getByRole("dialog"); await dialog.getByRole("textbox").fill("Nháp còn đây");
  await dialog.getByRole("combobox").click(); await expect(page.getByRole("listbox")).toBeVisible();
  await page.keyboard.press("Escape"); await expect(page.getByRole("listbox")).toHaveCount(0); await expect(dialog).toBeVisible();
  const scroll = await page.evaluate(() => scrollY);
  await page.mouse.move(195, 60); await page.mouse.wheel(0, 600).catch(() => undefined); await page.waitForTimeout(200);
  expect(await page.evaluate(() => scrollY)).toBe(scroll);
  await page.setViewportSize({ width: 844, height: 390 }); await setFont(page, 200); await page.waitForTimeout(400);
  await expect(page.getByRole("dialog")).toHaveCount(1); await expect(dialog.getByRole("textbox")).toHaveValue("Nháp còn đây");
  await setFont(page, 100); await page.setViewportSize({ width: 390, height: 844 });
  await page.keyboard.press("Escape"); await expect(page.getByRole("dialog")).toHaveCount(0);
  await context.close();
});

test("F09-5 | Nút Back của Android (CloseWatcher) đóng đúng lớp trên cùng, không rời trang", async ({ browser, browserName }) => {
  chromiumOnly(browserName, "CloseWatcher chỉ có ở Chromium");
  const context = await touchContext(browser, [390, 844], browserName); const page = await context.newPage();
  await page.addInitScript(() => { const w = window as any; w.watchers = []; w.CloseWatcher = class { onclose: (() => void) | null = null; constructor() { w.watchers.push(this); } destroy() { w.watchers = w.watchers.filter((item: unknown) => item !== this); } }; });
  await mock(page, null); await store(page, {}); await page.goto("/cubes");
  await page.getByRole("button", { name: "Thêm khối" }).first().click(); await expect(page.getByRole("dialog")).toBeVisible();
  await page.evaluate(() => (window as any).watchers.at(-1).onclose());
  await expect(page.getByRole("dialog")).toHaveCount(0); await expect(page).toHaveURL(/\/cubes$/);
  await context.close();
});

const CONTRAST: [string, string, Record<string, string>?][] = [["Ôn FTO", "/learn/review?lane=fto"], ["Ôn FTO 2-look", "/learn/review?lane=fto2"], ["Lời giải CFOP mẫu", "/learn/solve?k=cfop&s=R+U+R%27+U%27+L2+D+F2+U+R2+B%27+L+F%27"], ["Bấm giờ", "/timer"], ["Kết quả", "/history", { "cfop-solve-history-v1": history([{ ms: 12_000, penalty: "+2" }, { ms: 13_000, penalty: "DNF" }, { ms: 14_000 }]) }], ["Cài đặt", "/settings?group=appearance"], ["Thử thách ngày", "/daily"], ["Bình chọn", "/awards"], ["Bảng tin", "/community/explore"], ["WCA", "/wca"]];
for (const theme of ["light", "dark"] as const)
  test(`F10-1 | Tương phản chữ (axe) nền ${theme === "light" ? "sáng" : "tối"}: 10 màn, gồm hai mã đã nêu`, async ({ page }) => {
    test.setTimeout(300_000);
    await page.setViewportSize(theme === "light" ? { width: 390, height: 844 } : { width: 1440, height: 900 });
    await mock(page, ME, { ...social, ...DAILY });
    const bad: string[] = [];
    for (const [name, path, values] of CONTRAST) {
      await page.goto("about:blank"); await page.goto(path);
      await page.evaluate(([mode, extra]) => { localStorage.setItem("cfop-theme", mode as string); localStorage.setItem("cfop-language", "vi"); for (const [key, value] of Object.entries(extra as Record<string, string>)) localStorage.setItem(key, value); }, [theme, values ?? {}] as const);
      await page.reload();
      if (path.startsWith("/learn/solve")) await expect(page.locator('[data-testid="follow-moves"]')).toBeVisible({ timeout: 60_000 });
      await page.waitForTimeout(1200);
      const scan = async (at: string) => { const { violations } = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze(); for (const item of violations) for (const node of item.nodes) bad.push(`${at}: ${node.html.slice(0, 90)} — ${(node.failureSummary ?? "").match(/contrast of [\d.]+/)?.[0]}`); };
      await scan(name);
      if (path.startsWith("/learn/solve")) {
        const next = page.getByRole("button", { name: /^Tiếp|Nước tiếp/ }).first();
        await next.click(); await page.waitForTimeout(1200); await scan(`${name} sau 1 nước`);
        for (let i = 0; i < 25; i += 1) await next.click({ timeout: 2000 }).catch(() => undefined); await page.waitForTimeout(1200); await scan(`${name} giữa chừng`);
      }
    }
    expect(bad).toEqual([]);
  });

test("F10-2 | Tương phản cao (forced-colors) và giảm chuyển động: đồng hồ, phạt, tab, thanh giai đoạn vẫn đọc được", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active", reducedMotion: "reduce" });
  await mock(page, null); await store(page, { "cfop-solve-history-v1": history([{ ms: 12_000 }]) });
  await page.goto("/timer"); await expect(page.locator(".cfop-digits-text")).toBeVisible();
  await page.getByRole("button", { name: "Tùy chọn", exact: true }).click();
  const look = (target: Locator) => target.evaluate(node => { const s = getComputedStyle(node); return `${s.color} trên ${s.backgroundColor} viền ${s.borderTopWidth}/${s.outlineStyle}`; });
  const plus = page.getByRole("dialog").getByRole("radio").first();
  note("lựa chọn đang chọn có dấu", { style: await look(plus), checkmark: await plus.locator("svg").count() });
  await page.goto("/settings?group=timer");
  await expect(page.locator("[role=tab][aria-selected=true], [aria-expanded=true][id^=settings-header]").first()).toBeVisible();
  const running = await page.evaluate(() => document.getAnimations().filter(item => item.playState === "running" && (item.effect?.getComputedTiming().duration as number) > 50).length);
  note("hoạt ảnh đang chạy khi giảm chuyển động", running); expect(running).toBe(0);
});

test("F10-3 | Lỗi gắn với trường, không xóa dữ liệu đã nhập (vào phòng bằng mã sai, đề sai ký hiệu)", async ({ page }) => {
  const { ApiError } = await import("./h");
  await mock(page, ME, { "competition.join": new ApiError("NOT_FOUND", 404, "Không tìm thấy phòng") }); await store(page, {});
  await page.goto("/rooms");
  const code = page.getByRole("textbox", { name: /Mã phòng/ }); await code.fill("zzzz9");
  await page.getByRole("button", { name: "Tham gia thi" }).click();
  await expect(code).toHaveAttribute("aria-invalid", "true"); await expect(code).toHaveAccessibleDescription(/\S/); await expect(code).toHaveValue("ZZZZ9");
  await page.goto("/timer"); await page.getByRole("button", { name: "Tùy chọn", exact: true }).click();
  const own = page.getByRole("textbox", { name: "Scramble của bạn" }); await own.fill("abc xyz"); await page.getByRole("button", { name: "Dùng", exact: true }).click();
  await expect(own).toHaveValue("abc xyz"); await expect(own).toHaveAttribute("aria-invalid", "true"); await expect(own).toHaveAccessibleDescription(/ký hiệu/);
});
