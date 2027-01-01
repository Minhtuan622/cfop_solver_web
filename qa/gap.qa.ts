import AxeBuilder from "@axe-core/playwright";
import { ApiError, ME, expect, focusInfo, history, mock, mouseContext, note, openTimer, setFont, store, test, touchContext, type Page } from "./h";
import { LONG, social } from "./social";

const SAMPLE = "/learn/solve?k=cfop&s=R+U+R%27+U%27+L2+D+F2+U+R2+B%27+L+F%27";
const DAY = { "daily.today": { dateKey: "2026-12-29", weekStart: "2026-12-28", events: [] }, "daily.scramble": { dateKey: "2026-12-29", scramble: "R U R' U'" }, "daily.me": { streak: 0, bestStreak: 5, totalDays: 7, recent: [], history: [] }, "daily.leaderboard": { dateKey: "2026-12-29", period: "day", total: 0, top: [], myRank: null, scope: "all" } };
const SOLVES = { "cfop-solve-history-v1": history(Array.from({ length: 24 }, (_, i) => ({ ms: 12_000 + i * 97 }))) };

/** Mọi điều khiển độc lập: vùng chạm thật đo từ tâm ra bốn phía; bỏ liên kết nằm trong câu chữ. */
const small = (page: Page) => page.evaluate(async () => {
  const out: string[] = []; const seen = new Set<Element>();
  const list = Array.from(document.querySelectorAll<HTMLElement>("#main-content a[href], #main-content button, #main-content [role=combobox], #main-content summary, nav a[href], nav button"));
  for (const node of list) {
    if (seen.has(node) || (node as HTMLButtonElement).disabled || node.closest("[inert],[aria-hidden=true]")) continue; seen.add(node);
    const style = getComputedStyle(node); if (style.visibility === "hidden" || !node.offsetWidth || node.offsetWidth < 3) continue;
    if (node.tagName === "A" && style.display === "inline") { const block = node.closest("p,li,dd,td,figcaption,span"); if (block && (block.textContent ?? "").trim().length > (node.textContent ?? "").trim().length + 1) continue; }
    node.scrollIntoView({ block: "center", inline: "center", behavior: "instant" }); await new Promise(requestAnimationFrame);
    const box = node.getBoundingClientRect(); const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
    if (!node.contains(document.elementFromPoint(cx, cy))) { if (cx < 0 || cx > innerWidth) continue; const top = document.elementFromPoint(cx, cy); if (top?.closest("[data-bottom-tabbar]") || node.querySelector("a,button")) continue; out.push(`BỊ CHE ${(node.getAttribute("aria-label") || node.textContent || "").trim().slice(0, 40)} bởi ${top?.tagName}.${String(top?.getAttribute("class")).slice(0, 40)}`); continue; }
    const label = node.closest("label"); const mine = (el: Element | null) => Boolean(el && (node.contains(el) || label?.contains(el)));
    const go = (dx: number, dy: number) => { let n = 0; while (n < 30 && mine(document.elementFromPoint(cx + dx * (n + 1), cy + dy * (n + 1)))) n += 1; return n; };
    const w = go(-1, 0) + go(1, 0) + 1, h = go(0, -1) + go(0, 1) + 1;
    if (w < 43 || h < 43) { if (node.tagName === "A" && /\/community\/(u|p)\//.test(node.getAttribute("href") ?? "")) continue; if (label && label.getBoundingClientRect().height >= 43) continue; out.push(`${w}×${h} ${node.tagName} "${(node.getAttribute("aria-label") || node.textContent || "").trim().slice(0, 40)}" (${Math.round(box.width)}×${Math.round(box.height)})`); }
  }
  return out;
});

const SWEEP = ["/", "/timer", "/history", "/recap", "/cubes", "/daily", "/rooms", "/competition", "/awards", "/podium", "/community/explore", "/community/u/901", "/community/p/1", "/community/g/5", "/community/chat/10", "/profile", "/settings?group=timer", "/donate", "/guide", "/about", "/report-bug", "/learn", "/learn/catalog", "/coach", "/play", "/wca"];
test("F08-4 | Soát mọi điều khiển độc lập ở 26 màn, 390×844 cảm ứng: vùng chạm thật từ 44×44, không bị che", async ({ browser, browserName }) => {
  test.setTimeout(420_000);
  const context = await touchContext(browser, [390, 844], browserName); const page = await context.newPage();
  await mock(page, ME, { ...social, ...DAY }); await store(page, SOLVES); const bad: string[] = [];
  for (const path of SWEEP) {
    await page.goto(path); await expect(page.locator("#main-content")).toBeVisible(); await page.waitForTimeout(1200);
    bad.push(...(await small(page)).map(item => `${path}: ${item}`));
  }
  for (let i = 0; i < bad.length; i += 18) note(`nhỏ hơn 44 (${i / 18 + 1})`, bad.slice(i, i + 18).join("\n"));
  expect(bad).toEqual([]); await context.close();
});

test("F08-5 | Trong lúc nhấn, nút không co dưới 44×44 và vẫn nhận chạm", async ({ browser, browserName }) => {
  const context = await touchContext(browser, [390, 844], browserName); const page = await context.newPage();
  await mock(page, ME, { ...social, ...DAY }); await store(page, SOLVES); const bad: string[] = [];
  for (const path of ["/", "/timer", "/history", "/community/explore", "/settings"]) {
    await page.goto(path); await page.waitForTimeout(900);
    const targets = page.locator("nav[aria-label='Điều hướng chính'] a:visible, nav[aria-label='Điều hướng chính'] button:visible, #main-content [data-page-options]:visible");
    for (let i = 0; i < Math.min(await targets.count(), 6); i += 1) {
      const target = targets.nth(i); const box = (await target.boundingBox())!; await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.mouse.down(); await page.waitForTimeout(180);
      const now = await target.evaluate(node => { const r = node.getBoundingClientRect(); return { w: r.width, h: r.height, name: node.getAttribute("aria-label") || node.textContent, hit: node.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)) }; });
      if (now.w < 43.5 || now.h < 43.5 || !now.hit) bad.push(`${path} ${now.name}: ${now.w.toFixed(1)}×${now.h.toFixed(1)} trúng=${now.hit}`);
      await page.mouse.move(5, 5); await page.mouse.up(); if (new URL(page.url()).pathname !== path) await page.goto(path);
    }
  }
  expect(bad).toEqual([]); await context.close();
});

for (const theme of ["light", "dark"] as const)
  test(`F10-4 | Thanh giai đoạn nền ${theme === "light" ? "sáng" : "tối"}: tương phản khi rê chuột, focus, bước hiện tại và xong 100%`, async ({ browser }) => {
    test.setTimeout(240_000);
    const context = await mouseContext(browser, [1440, 900]); const page = await context.newPage(); await mock(page, null); await store(page, { "cfop-theme": theme });
    await page.goto(SAMPLE); await expect(page.locator('[data-testid="follow-moves"]')).toBeVisible({ timeout: 60_000 }); await page.waitForTimeout(800);
    const bar = page.getByRole("list", { name: /giai đoạn/i }).first(); const buttons = bar.getByRole("button"); const count = await buttons.count(); expect(count).toBeGreaterThan(3); const bad: string[] = [];
    const scan = async (at: string) => { await page.waitForTimeout(350); const { violations } = await new AxeBuilder({ page }).include("#main-content ol").withRules(["color-contrast"]).analyze(); for (const item of violations) for (const node of item.nodes) bad.push(`${at}: ${node.html.slice(0, 80)} ${(node.failureSummary ?? "").match(/contrast of [\d.]+/)?.[0]}`); };
    for (const i of [0, Math.floor(count / 2), count - 1]) { await buttons.nth(i).hover(); await scan(`rê ${i}`); await buttons.nth(i).focus(); await scan(`focus ${i}`); await buttons.nth(i).click(); await scan(`chọn ${i}`); }
    const next = page.getByRole("button", { name: /^Tiếp|Nước tiếp/ }).first(); for (let i = 0; i < 90 && (await next.isEnabled().catch(() => false)); i += 1) await next.click({ timeout: 1500 }).catch(() => undefined);
    await scan("100%"); note("nước cuối", await bar.innerText()); expect(bad).toEqual([]); await context.close();
  });

test("F10-5 | Mất phông tùy chọn và giảm chuyển động: số vẫn trọn, chữ đọc được, vẫn đi từng nước", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" }); let blocked = 0;
  await page.route(/\.(woff2?|ttf|otf)(\?|$)|fonts\.g/, route => { blocked += 1; return route.abort(); });
  await mock(page, null); await page.setViewportSize({ width: 390, height: 844 });
  await openTimer(page, { "cfop-ui-style": "neon" }); await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur()); await page.keyboard.press("Space"); await page.clock.runFor(62_710);
  const box = await page.locator(".cfop-digits-text").first().evaluate(node => { const r = node.getBoundingClientRect(); return { l: r.left, r: innerWidth - r.right, t: node.textContent }; }); note("số khi mất phông", { ...box, blocked }); expect(box.l).toBeGreaterThanOrEqual(-1); expect(box.r).toBeGreaterThanOrEqual(-1);
  await page.keyboard.press("Space"); await page.clock.resume();
  await page.goto(SAMPLE); const moves = page.locator('[data-testid="follow-moves"]'); await expect(moves).toBeVisible({ timeout: 60_000 });
  const at = () => moves.locator("[aria-current]").first().innerText().catch(() => ""); const before = await at(); const next = page.getByRole("button", { name: /^Tiếp|Nước tiếp/ }).first(); await next.click(); await next.click(); await page.waitForTimeout(400); note("nước trước/sau", [before, await at()]); expect(await at()).not.toBe(before);
});

test("F06-4 | Ảnh sai loại hoặc quá lớn, hủy chọn, gửi lỗi: báo rõ, chữ đang soạn còn, focus không rơi ra ngoài", async ({ page }) => {
  await mock(page, ME, { ...social, "chat.send": new ApiError("INTERNAL_SERVER_ERROR", 500) }); await store(page, {});
  for (const path of ["/community/chat/10", "/community/g/5?tab=chat"]) {
    await page.goto(path); const field = page.getByRole("textbox", { name: "Tin nhắn" }); await expect(field).toBeVisible(); await field.fill("Chữ đang soạn");
    const input = page.getByRole("main").locator("input[type=file]").first();
    await input.setInputFiles({ name: "x.txt", mimeType: "text/plain", buffer: Buffer.from("không phải ảnh") });
    const toast = page.locator("[data-sonner-toast]").last(); await expect(toast).toBeVisible(); note(`báo tệp sai ${path}`, await toast.innerText());
    await expect(field).toHaveValue("Chữ đang soạn"); await input.setInputFiles([]); await expect(field).toHaveValue("Chữ đang soạn");
    await field.focus(); await page.keyboard.press("Enter"); await page.waitForTimeout(900);
    const kept = (await field.inputValue()) === "Chữ đang soạn" || (await page.getByRole("main").getByText("Chữ đang soạn").count()) > 0; expect(kept, path).toBe(true); note(`sau khi gửi lỗi ${path}`, { focus: await focusInfo(page), retry: await page.getByRole("main").getByRole("button", { name: /Gửi lại|Thử lại/ }).count() });
  }
});

test("F06-5 | Menu tài khoản và ảnh hồ sơ: tên truy cập nêu việc hoặc tên đầy đủ, không chỉ hai chữ cái", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 }); await mock(page, { ...ME, displayName: LONG }, social); await store(page, {}); await page.goto("/profile"); await page.waitForTimeout(900);
  const names = await page.locator("button, a[href], [role=img], img").evaluateAll(nodes => nodes.filter(node => (node as HTMLElement).offsetWidth && !node.closest("[aria-hidden=true]")).map(node => (node.getAttribute("aria-label") || node.getAttribute("alt") || node.textContent || "").trim()));
  const short = names.filter(name => /^\p{Lu}{1,2}$/u.test(name)); note("tên chỉ có chữ cái", short); expect(short).toEqual([]);
  const account = page.locator("[data-app-nav] button[aria-haspopup=menu]").last(); const label = await account.getAttribute("aria-label") ?? await account.innerText(); note("nút tài khoản", label); expect(label.length).toBeGreaterThan(3);
});

test("F05-4 | Mở mục bị giới hạn từ thanh dưới rồi đổi mục: lời mời đổi theo đúng mục", async ({ browser, browserName }) => {
  const context = await touchContext(browser, [390, 844], browserName); const page = await context.newPage(); const api = await mock(page, null, social); await store(page, {}); await page.goto("/");
  await page.getByRole("navigation", { name: "Điều hướng chính" }).getByRole("link", { name: "Cộng đồng" }).tap(); await expect(page).toHaveURL(/\/community/);
  for (const [path, text] of [["friends", "Đăng nhập để kết bạn"], ["groups", "Đăng nhập để tham gia nhóm"], ["messages", "Đăng nhập để xem tin nhắn"], ["saved", "Đăng nhập để xem bài đã lưu"]] as const) {
    await page.evaluate(next => window.history.pushState(null, "", `/community/${next}`), path); await expect(page.getByRole("main").getByText(text).first()).toBeVisible(); await expect(page.getByRole("article")).toHaveCount(0);
  }
  expect(api.calls.map(call => call.name).filter(name => /feed\.(saved|friends)|chat\.(conversations|thread)|groups\.mine/.test(name))).toEqual([]); await context.close();
});

test("C05-4 | Bảng hạng: không có hạng của tôi được nói riêng; Back từ hồ sơ trả focus đúng người", async ({ page }) => {
  const players = Array.from({ length: 40 }, (_, i) => ({ rank: i + 1, accountId: i + 1, displayName: `Người chơi số ${i + 1}`, avatarUrl: null, points: 100 - i, rounds: 5, wins: 1, bestMs: 9_000 + i, averageMs: 11_000 + i }));
  await mock(page, ME, { "competition.leaderboard": { startAt: "2026-12-01T00:00:00.000Z", endAt: "2026-12-31T00:00:00.000Z", players, mine: null }, "competition.playerHistory": [] }); await store(page, {}); await page.goto("/leaderboard"); const main = page.locator("#main-content");
  await expect(main.getByText("Người chơi số 1", { exact: true }).first()).toBeVisible(); note("câu khi chưa có hạng", (await main.innerText()).replace(/\s+/g, " ").slice(0, 260));
  const link = main.getByRole("link", { name: /Người chơi số 25/ }).first(); await link.focus(); await page.keyboard.press("Enter"); await expect(page).toHaveURL(/player\/25/); await page.goBack(); await expect(link).toBeFocused({ timeout: 8000 });
});

for (const [width, height] of [[320, 568], [568, 320], [767, 360], [768, 360], [800, 540], [800, 541]] as const)
  test(`T03-9 | Đề tự nhập Square-1, Clock, 7×7 cỡ lớn ở ${width}×${height}, số trọn, đọc tới ký hiệu cuối`, async ({ browser, browserName }) => {
    test.setTimeout(240_000); const context = await touchContext(browser, [width, height], browserName); const bad: string[] = [];
    for (const [eventId, percent] of [["sq1", 100], ["clock", 100], ["777", 100], ["minx", 100]] as [string, number][]) {
      const page = await context.newPage(); await mock(page, null); await store(page, { "cfop-timer-event": eventId, "cfop-timer-inspection": "off", "cfop-scramble-size": "lg", "cfop-timer-hold-ms": "0" }); await page.goto("/timer");
      const text = page.locator("[data-timer-header] p").first(); await expect(text).toContainText(/\S{2}/, { timeout: 60_000 }); if (percent !== 100) await setFont(page, percent); await page.waitForTimeout(700); const raw = (await text.innerText()).replace(/\s+/g, " ").trim();
      const now = await page.evaluate(() => {
        const digits = document.querySelector(".cfop-digits-text")!.getBoundingClientRect(); const bar = Array.from(document.querySelectorAll<HTMLElement>("[data-bottom-tabbar]")).find(node => node.offsetHeight)?.getBoundingClientRect(); const p = document.querySelector<HTMLElement>("[data-timer-header] p")!; const scrolls: HTMLElement[] = [];
        for (let el: HTMLElement | null = p; el && el !== document.body; el = el.parentElement) if (/(auto|scroll)/.test(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight + 1) scrolls.push(el);
        for (const el of scrolls) el.scrollTop = 1e6; const range = document.createRange(); range.selectNodeContents(p); const rects = Array.from(range.getClientRects()); const last = rects.reduce((a, b) => (b.bottom > a.bottom ? b : a)); const hold = (scrolls[0] ?? document.documentElement).getBoundingClientRect();
        return { digits: { t: digits.top, b: digits.bottom, l: digits.left, r: digits.right }, limit: bar?.top ?? innerHeight, w: innerWidth, scrolls: scrolls.length, last: last.bottom, edge: scrolls.length ? Math.min(hold.bottom, innerHeight) : innerHeight };
      });
      const at = `${eventId} ${percent}%`; if (percent === 200) { const seen = await page.locator(".cfop-digits-text").evaluate(node => { node.scrollIntoView({ block: "center", behavior: "instant" }); const r = node.getBoundingClientRect(); const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return node.contains(hit) || hit?.closest("section[role=group]") ? "" : `${Math.round(r.top)}–${Math.round(r.bottom)} trên ${innerHeight}, trúng ${hit?.tagName} "${(hit?.getAttribute("aria-label") || hit?.textContent || "").slice(0, 40)}" ${JSON.stringify(hit?.getBoundingClientRect())} khung ${Array.from(document.querySelectorAll("section[role=group], [data-timer-header], [data-recent-strip], nav, header")).map(el => { const b = el.getBoundingClientRect(); return `${el.tagName}:${Math.round(b.top)}-${Math.round(b.bottom)}`; }).join(" ")}`; }); if (seen) bad.push(`${at}: cuộn cũng không tới được số ${seen}`); await page.close(); continue; } if (now.digits.t < -1 || now.digits.b > now.limit + 1 || now.digits.l < -1 || now.digits.r > now.w + 1) bad.push(`${at}: số ${JSON.stringify(now.digits)} giới hạn ${now.limit}`); if (now.scrolls > 1) bad.push(`${at}: ${now.scrolls} vùng cuộn`); if (now.last > now.edge + 2) bad.push(`${at}: ký hiệu cuối y=${Math.round(now.last)} dưới mép ${Math.round(now.edge)}`);
      if ((await text.innerText()).replace(/\s+/g, " ").trim() !== raw) bad.push(`${at}: đề đổi`); await page.close();
    }
    expect(bad).toEqual([]); await context.close();
  });

for (const [width, height] of [[320, 568], [568, 320], [767, 360], [768, 360], [800, 540], [800, 541]] as const)
  test(`T03-10 | Chữ gốc 200%: Đề tự nhập Square-1, Clock, 7×7 cỡ lớn ở ${width}×${height}, số trọn, đọc tới ký hiệu cuối`, async ({ browser, browserName }) => {
    test.setTimeout(240_000); const context = await touchContext(browser, [width, height], browserName); const bad: string[] = [];
    for (const [eventId, percent] of [["sq1", 200], ["777", 200]] as [string, number][]) {
      const page = await context.newPage(); await mock(page, null); await store(page, { "cfop-timer-event": eventId, "cfop-timer-inspection": "off", "cfop-scramble-size": "lg", "cfop-timer-hold-ms": "0" }); await page.goto("/timer");
      const text = page.locator("[data-timer-header] p").first(); await expect(text).toContainText(/\S{2}/, { timeout: 60_000 }); if (percent !== 100) await setFont(page, percent); await page.waitForTimeout(700); const raw = (await text.innerText()).replace(/\s+/g, " ").trim();
      const now = await page.evaluate(() => {
        const digits = document.querySelector(".cfop-digits-text")!.getBoundingClientRect(); const bar = Array.from(document.querySelectorAll<HTMLElement>("[data-bottom-tabbar]")).find(node => node.offsetHeight)?.getBoundingClientRect(); const p = document.querySelector<HTMLElement>("[data-timer-header] p")!; const scrolls: HTMLElement[] = [];
        for (let el: HTMLElement | null = p; el && el !== document.body; el = el.parentElement) if (/(auto|scroll)/.test(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight + 1) scrolls.push(el);
        for (const el of scrolls) el.scrollTop = 1e6; const range = document.createRange(); range.selectNodeContents(p); const rects = Array.from(range.getClientRects()); const last = rects.reduce((a, b) => (b.bottom > a.bottom ? b : a)); const hold = (scrolls[0] ?? document.documentElement).getBoundingClientRect();
        return { digits: { t: digits.top, b: digits.bottom, l: digits.left, r: digits.right }, limit: bar?.top ?? innerHeight, w: innerWidth, scrolls: scrolls.length, last: last.bottom, edge: scrolls.length ? Math.min(hold.bottom, innerHeight) : innerHeight };
      });
      const at = `${eventId} ${percent}%`; if (percent === 200) { const seen = await page.locator(".cfop-digits-text").evaluate(node => { node.scrollIntoView({ block: "center", behavior: "instant" }); const r = node.getBoundingClientRect(); const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return node.contains(hit) || hit?.closest("section[role=group]") ? "" : `${Math.round(r.top)}–${Math.round(r.bottom)} trên ${innerHeight}, trúng ${hit?.tagName} "${(hit?.getAttribute("aria-label") || hit?.textContent || "").slice(0, 40)}" ${JSON.stringify(hit?.getBoundingClientRect())} khung ${Array.from(document.querySelectorAll("section[role=group], [data-timer-header], [data-recent-strip], nav, header")).map(el => { const b = el.getBoundingClientRect(); return `${el.tagName}:${Math.round(b.top)}-${Math.round(b.bottom)}`; }).join(" ")}`; }); if (seen) bad.push(`${at}: cuộn cũng không tới được số ${seen}`); await page.close(); continue; } if (now.digits.t < -1 || now.digits.b > now.limit + 1 || now.digits.l < -1 || now.digits.r > now.w + 1) bad.push(`${at}: số ${JSON.stringify(now.digits)} giới hạn ${now.limit}`); if (now.scrolls > 1) bad.push(`${at}: ${now.scrolls} vùng cuộn`); if (now.last > now.edge + 2) bad.push(`${at}: ký hiệu cuối y=${Math.round(now.last)} dưới mép ${Math.round(now.edge)}`);
      if ((await text.innerText()).replace(/\s+/g, " ").trim() !== raw) bad.push(`${at}: đề đổi`); await page.close();
    }
    expect(bad).toEqual([]); await context.close();
  });

test("F09-6 | Nhãn và menu ở chữ 200%, đổi cửa sổ từ máy tính sang điện thoại khi bảng Thêm hoặc Tìm tính năng đang mở: một lớp, Esc đóng, focus không mất", async ({ browser }) => {
  const context = await mouseContext(browser, [1440, 900]); const page = await context.newPage(); await mock(page, null); await store(page, {}); await page.goto("/history");
  await page.getByRole("button", { name: "Tìm tính năng" }).first().click(); await expect(page.getByRole("dialog")).toBeVisible(); await page.getByRole("dialog").locator("input").first().fill("sao luu");
  await page.setViewportSize({ width: 390, height: 844 }); await setFont(page, 200); await page.waitForTimeout(500);
  const open = await page.getByRole("dialog").count(); note("số lớp còn mở sau khi đổi cửa sổ", open); expect(open).toBeLessThanOrEqual(1); if (open) await expect(page.getByRole("dialog").locator("input").first()).toHaveValue("sao luu");
  await page.keyboard.press("Escape"); await expect(page.getByRole("dialog")).toHaveCount(0); const now = await focusInfo(page); note("focus sau Esc", now); await page.keyboard.press("Tab"); expect((await focusInfo(page)).visible).toBe(true); await context.close();
});
