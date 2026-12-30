import { ApiError, ME, blockedPoints, expect, focusInfo, mock, note, setFont, store, test, tick, touchContext, type Handlers, type Page } from "./h";
import { DATE, SCRAMBLE, daily } from "./room";

const WIDTHS = [280, 314, 315, 316, 320, 399, 400, 401, 412, 430, 440, 447, 448, 449, 639, 640];
for (const [lang, percent, numbers] of [["vi", 100, [0, 5, 7]], ["vi", 100, [365, 1204, 1310]], ["en", 100, [365, 1204, 1310]], ["vi", 200, [365, 1204, 1310]], ["en", 200, [0, 5, 7]]] as const)
  test(`C02-1 | Hàng chọn môn ${lang}, chữ ${percent}%, số ${numbers.join("/")}: đủ chữ, không va nhau ở 16 bề rộng`, async ({ browser, browserName }) => {
    const context = await touchContext(browser, [280, 869], browserName); const page = await context.newPage();
    await mock(page, ME, daily({ "daily.me": { streak: numbers[0], bestStreak: numbers[1], totalDays: numbers[2], recent: [], history: [] } })); await store(page, { "cfop-language": lang }); await page.goto("/daily"); await expect(page.getByText(SCRAMBLE)).toBeVisible();
    if (percent !== 100) await setFont(page, percent); const bad: string[] = [];
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 869 }); await page.waitForTimeout(120);
      const now = await page.evaluate(() => {
        const pick = document.querySelector<HTMLElement>("#main-content [role=combobox]")!; const row = pick.closest(".flex.flex-wrap") ?? pick.parentElement!.parentElement!; const list: string[] = [];
        if (pick.scrollWidth - pick.clientWidth > 1) list.push(`môn cụt ${pick.scrollWidth}/${pick.clientWidth}`);
        const boxes = [pick, ...Array.from(row.querySelectorAll<HTMLElement>("p > span, [data-page-options]"))].filter(node => node.offsetWidth > 0);
        for (const node of boxes) { const r = node.getBoundingClientRect(); if (r.left < -0.5 || r.right > innerWidth + 0.5) list.push(`tràn: ${node.textContent}`); if (node.scrollWidth - node.clientWidth > 1 && node.tagName !== "SPAN") list.push(`cụt: ${node.textContent}`); }
        for (let i = 0; i < boxes.length; i += 1) for (let k = i + 1; k < boxes.length; k += 1) { if (boxes[i]!.contains(boxes[k]!) || boxes[k]!.contains(boxes[i]!)) continue; const a = boxes[i]!.getBoundingClientRect(), b = boxes[k]!.getBoundingClientRect(); if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1) list.push(`đè: ${boxes[i]!.textContent} × ${boxes[k]!.textContent}`); }
        return { list, text: boxes.slice(1).map(node => node.textContent?.trim()).join(" | ") };
      });
      if (now.list.length) bad.push(`${width}: ${now.list.join("; ")}`); if (width === 412) note("chữ của cụm số", now.text);
    }
    expect(bad).toEqual([]); await context.close();
  });

const NOW = "2026-12-29T05:00:00Z";
const start = async (page: Page, handlers: Handlers = {}, values: Record<string, string> = {}, now = NOW) => { await page.clock.install({ time: new Date(now) }); const api = await mock(page, ME, daily(handlers)); await store(page, { "cfop-timer-inspection": "off", "cfop-timer-hold-ms": "0", ...values }); await page.goto("/daily"); await expect(page.getByRole("heading", { level: 1 })).toBeVisible(); return api; };
const draft = (elapsedMs: number, dateKey = DATE) => JSON.stringify({ elapsedMs, inspectionMs: 0, automaticPenalty: "none", penalty: "none", dateKey });
const key = (event = "333", day = DATE, account = 701) => `cfop-daily-pending:${account}:${day}:${event}`;
const choose = async (page: Page, name: RegExp) => { await page.getByRole("combobox", { name: "Chọn nội dung" }).click(); await page.getByRole("option", { name }).first().click(); };

test("C03-1 | Lượt nháp nêu ngày, môn, chưa nộp; phạt đang chọn có chữ và trạng thái; đổi môn rồi quay lại, tải lại vẫn còn", async ({ page }) => {
  await start(page, {}, { [key()]: draft(12_340) }); await expect(page.getByText("12.34").first()).toBeVisible();
  const at = page.locator("#main-content"); const text = (await at.innerText()).replace(/\s+/g, " "); note("chữ quanh lượt nháp", text.slice(0, 900)); expect(text).toMatch(/29\/12/); expect(text).toMatch(/chưa nộp|Chưa nộp|chưa gửi/);
  await page.getByRole("group", { name: "Phạt" }).getByRole("button", { name: "+2" }).click(); await expect(page.getByRole("group", { name: "Phạt" }).getByRole("button", { name: "+2" })).toHaveAttribute("aria-pressed", "true"); await expect(page.getByText(/14\.34\+/).first()).toBeVisible();
  await choose(page, /^2[×x]2/); await expect(page.getByText(/14\.34\+/)).toHaveCount(0); await choose(page, /^3[×x]3[×x]3$/); await expect(page.getByText(/14\.34\+/).first()).toBeVisible(); await page.reload(); await expect(page.getByText(/14\.34\+/).first()).toBeVisible();
});

test("C03-2 | Nộp chậm và bấm hai lần chỉ gửi một lần; mất mạng vẫn thấy giá trị vừa đo; đúng ngày và tài khoản", async ({ page, context }) => {
  const api = await start(page, { "daily.submit": { ok: true } }, { [key()]: draft(12_340), [key("333", DATE, 999)]: draft(9_990) }); api.delay["daily.submit"] = 1500;
  await expect(page.getByText(/9\.99/)).toHaveCount(0); const submit = page.getByRole("button", { name: /^Nộp/ }).first(); await context.setOffline(true); await submit.click(); await expect(page.getByText("12.34").first()).toBeVisible(); await expect(page.getByRole("status").filter({ hasText: /mạng/ }).first()).toBeVisible();
  api.handlers["daily.today"] = { dateKey: DATE, weekStart: "2026-12-28", events: [{ eventId: "333", mine: { elapsedMs: 12_340, penalty: "none" } }] }; await context.setOffline(false); await submit.click({ force: true, timeout: 1000 }).catch(() => undefined);
  await expect.poll(async () => { await tick(page, 500); return page.getByText(/Đã nộp/).count(); }, { timeout: 15_000 }).toBeGreaterThan(0);
  const sent = api.calls.filter(call => call.name === "daily.submit"); expect(sent).toHaveLength(1); expect(sent[0]!.input).toMatchObject({ eventId: "333", elapsedMs: 12_340, dateKey: DATE });
  expect(await page.evaluate(name => localStorage.getItem(name), key("333", DATE, 999))).not.toBeNull();
});

test("C03-3 | Qua nửa đêm: đang đo thì lượt tính cho ngày của đề; sáng ngày mới vẫn nộp được lượt cũ dù đã nộp hôm nay", async ({ page }) => {
  let day = DATE; const today = () => ({ dateKey: day, weekStart: "2026-12-28", events: [] as unknown[] });
  const api = await start(page, { "daily.today": today, "daily.scramble": () => ({ dateKey: day, scramble: SCRAMBLE }), "daily.submit": { ok: true } }, {}, "2026-12-29T16:59:30Z");
  await expect(page.locator(".cfop-digits-text")).toBeVisible(); await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur()); await page.clock.pauseAt(new Date("2026-12-29T16:59:50Z")); await page.keyboard.press("Space"); await tick(page, 3000); await page.keyboard.press("Space"); day = "2026-12-30"; await tick(page, 22_000); await page.keyboard.press("Space"); await tick(page, 1500); await page.waitForTimeout(400);
  const stored = await page.evaluate(() => Object.entries(localStorage).filter(([name]) => name.startsWith("cfop-daily-pending"))); note("nháp sau nửa đêm", stored); expect(stored).toHaveLength(1); expect(JSON.parse(stored[0]![1] as string).dateKey).toBe(DATE);
  api.handlers["daily.today"] = { dateKey: "2026-12-30", weekStart: "2026-12-28", events: [{ eventId: "333", mine: { elapsedMs: 9_870, penalty: "none" } }] };
  await page.evaluate(([from, to]) => { const [entry] = Object.entries(localStorage).filter(([name]) => name.startsWith("cfop-daily-pending")); localStorage.removeItem(entry![0]); localStorage.setItem(from!, to!); }, [key(), stored[0]![1] as string]);
  await page.reload(); await expect.poll(async () => { await tick(page, 100); return page.getByText(/22\.00/).count(); }, { timeout: 20_000 }).toBeGreaterThan(0); note("chữ khi nộp lượt hôm trước", (await page.locator("#main-content").innerText()).replace(/\s+/g, " ").slice(0, 500)); await page.getByRole("button", { name: /^Nộp/ }).first().click(); await expect.poll(async () => { await tick(page, 200); return api.calls.filter(call => call.name === "daily.submit").length; }).toBe(1); expect(api.calls.find(call => call.name === "daily.submit")!.input).toMatchObject({ dateKey: DATE });
});

test("C03-4 | Bảng xếp hạng nói rõ đang xem ngày nào, phạm vi nào; đề cũ; đếm ngược không bị đọc từng giây; chuỗi ngày có bản chữ", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 }); const rows = [{ dateKey: "2026-12-27", eventId: "333", elapsedMs: 13_000, penalty: "none" }, { dateKey: "2026-12-28", eventId: "333", elapsedMs: 12_000, penalty: "none" }];
  await start(page, { "daily.me": { streak: 2, bestStreak: 5, totalDays: 7, recent: [], history: rows }, "daily.pastScramble": { dateKey: "2026-12-28", scramble: "F2 B2 L" } });
  const live = await page.getByText(/Thử thách mới sau|mới sau/).first().evaluate(node => Boolean(node.closest("[aria-live=polite],[aria-live=assertive],[role=status],[role=timer]"))); expect(live).toBe(false);
  const main = page.locator("#main-content"); const said: string[] = [(await main.innerText()).match(/.*29\/12.*/g)?.join(" / ") ?? ""]; await page.getByRole("combobox", { name: /Phạm vi bảng xếp hạng/ }).first().click(); await page.getByRole("option").nth(1).click(); await page.waitForTimeout(300); const week = await main.innerText(); said.push(week.match(/.*(tuần|28\/12).*/gi)?.join(" / ") ?? ""); note("câu nêu bộ lọc", said); expect(said[1]).not.toBe("");
  const list = main.locator("details summary").first(); if (await list.count()) { await list.click(); await expect(main.getByText(/28\/12.*12\.00/).first()).toBeVisible(); }
});
test("C03-5 | Khách thấy lời mời đăng nhập, không bấm giờ được", async ({ page }) => { await mock(page, null, daily()); await store(page, {}); await page.goto("/daily"); await expect(page.getByRole("main").getByRole("button", { name: /Đăng nhập/ }).first()).toBeVisible(); await expect(page.locator(".cfop-digits-text")).toHaveCount(0); });

const players = (count: number) => Array.from({ length: count }, (_, i) => ({ accountId: i + 1, displayName: `Người chơi số ${i + 1} có tên rất dài để thử cắt chữ`, avatarUrl: null, points: 100 - i, rounds: 5, wins: 1, bestMs: 9_000 + i, averageMs: 11_000 + i }));
test("C05-1 | Tuần trống: có lối Xem tháng này, bỏ lọc nội dung; lỗi tải khác với trống", async ({ page }) => {
  const api = await mock(page, null); await store(page, {}); await page.goto("/competition"); const main = page.locator("#main-content"); await expect(main.getByRole("heading", { level: 1 })).toBeAttached(); await page.waitForTimeout(600); note("khi trống", (await main.innerText()).replace(/\s+/g, " ").slice(0, 700));
  const month = main.getByRole("button", { name: /tháng này/i }).or(main.getByRole("link", { name: /tháng này/i })).last(); await expect(month).toBeVisible(); await month.click(); await expect.poll(() => api.calls.filter(call => call.name === "competition.leaderboard").at(-1)?.input?.period).toBe("month");
  api.handlers["competition.leaderboard"] = new ApiError("INTERNAL_SERVER_ERROR", 500); await page.reload(); await expect(main.getByRole("button", { name: "Thử lại" })).toBeVisible({ timeout: 20_000 });
});
for (const [width, percent] of [[280, 100], [320, 100], [320, 200]] as const)
  test(`C05-2 | Hồ sơ thi đấu ${width}px chữ ${percent}%: tên dài, DNF, 12 người, giờ nộp xem được, nút không bị cắt, bảng cuộn cục bộ`, async ({ browser, browserName }) => {
    const context = await touchContext(browser, [width, 653], browserName); const page = await context.newPage(); const people = players(12);
    await mock(page, ME, { "competition.playerHistory": [{ room: { id: 1, code: "ABCD", name: "Phòng thi có tên rất dài để thử cắt chữ", eventId: "333", format: "ao5", updatedAt: "2026-12-22T00:00:00.000Z" }, myRank: 3, myScore: 10_870, roundLimit: 1000, results: Array.from({ length: 5 }, (_, i) => ({ roundId: i, accountId: 1, roundSequence: i + 996, elapsedMs: 754_320, inspectionMs: 14_200, penalty: i === 1 ? "DNF" : i === 2 ? "+2" : "none", submittedAt: "2026-12-22T00:00:00.000Z" })), standings: people.map((p, i) => ({ accountId: p.accountId, displayName: p.displayName, score: i === 5 ? null : 754_320 })) }] }); await store(page, {}); await page.goto("/competition/player/1"); if (percent !== 100) await setFont(page, percent);
    const toggle = page.getByRole("button", { name: "Bảng xếp hạng phòng" }); await toggle.scrollIntoViewIfNeeded(); expect(await blockedPoints(toggle, 4)).toEqual([]); await toggle.tap(); await expect(page.getByText(/Người chơi số 12/).first()).toBeAttached();
    const bad = await page.locator("#main-content").evaluate(main => { const cuts: string[] = []; for (const node of Array.from(main.querySelectorAll<HTMLElement>("a,button,b,strong,time,dd")).filter(item => !item.closest(".season-scene [aria-hidden]"))) { const r = node.getBoundingClientRect(); if (!r.width) continue; let scroll = false; for (let el = node.parentElement; el && el !== document.body; el = el.parentElement) { if (/(auto|scroll)/.test(getComputedStyle(el).overflowX) && el.scrollWidth > el.clientWidth) scroll = true; } if (!scroll && (r.right > innerWidth + 1 || r.left < -1)) cuts.push(node.textContent!.slice(0, 40)); } return cuts; }); expect(bad).toEqual([]);
    note("giờ nộp có trong trang", /\d{1,2}:\d{2}/.test(await page.locator("#main-content").innerText())); await context.close();
  });
test("C05-3 | Mở người chơi rồi Back giữ kỳ, môn; ID không hợp lệ báo rõ, không giống hồ sơ thật", async ({ page }) => {
  const api = await mock(page, ME, { "competition.leaderboard": { startAt: "2026-12-01T00:00:00.000Z", endAt: "2026-12-31T00:00:00.000Z", players: players(40), mine: null } }); await store(page, {}); await page.goto("/competition?period=month&event=222").catch(() => undefined); const main = page.locator("#main-content"); const link = main.getByRole("link", { name: /Người chơi số 30/ }).first(); await link.scrollIntoViewIfNeeded(); const y = await page.evaluate(() => scrollY); const url = page.url(); const last = api.calls.filter(call => call.name === "competition.leaderboard").at(-1)?.input;
  await link.click(); await expect(page).toHaveURL(/player\/30/); await page.goBack(); await expect(page).toHaveURL(url); await expect(link).toBeVisible(); await page.waitForTimeout(500); note("cuộn trước/sau", [y, await page.evaluate(() => scrollY)]); expect(api.calls.filter(call => call.name === "competition.leaderboard").at(-1)?.input).toEqual(last); expect(Math.abs((await page.evaluate(() => scrollY)) - y)).toBeLessThan(200);
  for (const id of ["abc", "0", "-3", "1e9x"]) { await page.goto(`/competition/player/${id}`); await expect(page.getByText(/không hợp lệ|Không tìm thấy|không tồn tại/i).first(), id).toBeVisible(); }
});
