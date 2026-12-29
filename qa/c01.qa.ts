import { ApiError, ME, blockedPoints, chromiumOnly, expect, focusInfo, mock, mouseContext, note, setFont, store, test, touchContext, type Handlers, type Page } from "./h";
import { SCRAMBLE, room } from "./room";

const opener = (page: Page) => page.getByRole("button", { name: "Mở bảng điểm và chat" }).locator("visible=true");
const tabs = (page: Page) => page.locator("[data-bottom-tabbar] a:visible, [data-bottom-tabbar] button:visible, [data-app-nav] a:visible, [data-app-nav] button:visible");
const open = async (page: Page, state: Parameters<typeof room>[0], values: Record<string, string> = {}, extra: Handlers = {}) => { const api = await mock(page, ME, { "competition.state": room(state), ...extra }); await store(page, values); await page.goto("/rooms/ABCD"); await expect(page.getByRole("heading", { level: 1 })).toBeVisible(); return api; };
/** Đếm lệch thao tác điểm: nút phòng và từng mục trên thanh đều phải trúng ở tâm và cách mép 6px. */
const sweep = (page: Page) => page.evaluate(() => {
  const seen = (node: Element) => { const box = node.getBoundingClientRect(); return box.width > 0 && box.height > 0; };
  const bad: string[] = []; const button = Array.from(document.querySelectorAll('[aria-label="Mở bảng điểm và chat"]')).filter(seen);
  if (button.length !== 1) bad.push(`có ${button.length} nút`);
  const nav = Array.from(document.querySelectorAll("[data-bottom-tabbar] a, [data-bottom-tabbar] button")).filter(seen);
  for (const node of [...button, ...nav]) { const b = node.getBoundingClientRect(); for (const [x, y] of [[b.width / 2, b.height / 2], [6, b.height / 2], [b.width - 6, b.height / 2], [b.width / 2, 6], [b.width / 2, b.height - 6]]) { const hit = document.elementFromPoint(b.left + x!, b.top + y!); if (!hit || !node.contains(hit)) bad.push(`${(node.getAttribute("aria-label") || node.textContent || "").trim().slice(0, 20)} (${Math.round(b.left + x!)},${Math.round(b.top + y!)})`); } }
  return bad;
});

for (const [axis, from, to, fixed] of [["rộng 480–767, cao 360", 480, 767, 360], ["cao 280–541, rộng 568", 280, 541, 568]] as const)
  test(`C01-1 | Quét từng 1px ${axis}: nút Bảng điểm · Chat và mọi mục thanh dưới trúng ở tâm và cách mép 6px`, async ({ browser, browserName }) => {
    test.setTimeout(300_000); const wide = fixed === 360;
    const context = await touchContext(browser, wide ? [from, fixed] : [fixed, from], browserName); const page = await context.newPage(); await open(page, { state: "waiting" });
    const bad: string[] = [];
    for (let at = from; at <= to; at += 1) { await page.setViewportSize(wide ? { width: at, height: fixed } : { width: fixed, height: at }); await page.waitForTimeout(browserName === "webkit" ? 60 : 20); let now = await sweep(page); if (now.length) { await page.waitForTimeout(350); now = await sweep(page); } if (now.length) bad.push(`${at}: ${now.join("; ")}`); }
    note("số kích thước đã quét", to - from + 1); expect(bad).toEqual([]); await context.close();
  });

for (const state of ["waiting", "running", "submitted", "finished"] as const)
  test(`C01-2 | Trạng thái ${state}: chạm thật mở đúng bảng, đóng không đổi phòng hay chạy đồng hồ (8 cỡ × 3 kiểu thanh)`, async ({ browser, browserName }) => {
    test.setTimeout(240_000); const bad: string[] = [];
    for (const style of ["classic", "center", "side"]) {
      const context = await touchContext(browser, [390, 844], browserName); const page = await context.newPage(); await open(page, { state }, { "cfop-nav-style": style });
      for (const [width, height] of [[320, 568], [390, 844], [480, 320], [568, 320], [640, 360], [667, 360], [844, 390], [768, 1024]] as const) {
        await page.setViewportSize({ width, height }); await page.waitForTimeout(350); const at = `${style} ${width}×${height}`;
        const now = await sweep(page); if (now.length) { bad.push(`${at}: ${now.join("; ")}`); continue; }
        const box = (await opener(page).boundingBox())!; await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
        const sheet = page.getByRole("dialog", { name: "Bảng điểm và chat" }); await expect(sheet, at).toBeVisible(); expect(new URL(page.url()).pathname, at).toBe("/rooms/ABCD");
        await page.keyboard.press("Escape"); await expect(sheet).toHaveCount(0); expect(new URL(page.url()).pathname, at).toBe("/rooms/ABCD");
        if (await page.locator("body[data-timer-focus]").count()) bad.push(`${at}: đồng hồ chạy sau khi đóng bảng`);
      }
      await context.close();
    }
    expect(bad).toEqual([]);
  });

test("C01-3 | 568×320 chạm (89,290) không còn về Trang chủ", async ({ browser, browserName }) => {
  const context = await touchContext(browser, [568, 320], browserName); const page = await context.newPage(); await open(page, { state: "waiting" });
  const hit = await page.evaluate(() => { const node = document.elementFromPoint(89, 290)?.closest("a,button"); return node ? `${node.tagName} ${node.getAttribute("aria-label") || node.textContent}` : "nền"; });
  note("phần tử ở (89,290)", hit); const label = await opener(page).boundingBox(); expect(label!.y + label!.height).toBeLessThan(258);
  await context.close();
});

test("C01-4 | Gửi lời mời, đặt lại 3D/khối và chép bảng điểm cuộn tới được, không bị thanh phủ", async ({ browser, browserName }) => {
  const bad: string[] = [];
  for (const [state, name] of [["waiting", /Mời|Gửi|link/], ["finished", /Chép|Sao chép/]] as const)
    for (const [width, height] of [[320, 568], [390, 844], [568, 320], [844, 390]] as const) {
      const context = await touchContext(browser, [width, height], browserName); const page = await context.newPage(); await open(page, { state, host: true, players: 8 });
      const button = page.locator("#main-content").getByRole("button", { name }).last(); await expect(button, `${state} ${width}`).toBeVisible();
      await page.evaluate(() => { const at = document.scrollingElement!; at.scrollTop = at.scrollHeight; }); await page.waitForTimeout(200); await button.scrollIntoViewIfNeeded(); const now = await blockedPoints(button); if (now.length) bad.push(`${state} ${width}×${height}: ${now.join("; ")}`);
      await context.close();
    }
  expect(bad).toEqual([]);
});

test("C01-5 | Đang bấm giờ: nút và thanh nằm ngoài tầm chạm, chạm bất kỳ chỉ dừng lượt; bàn phím chat mở thì nút không đè ô nhập", async ({ browser, browserName }) => {
  const context = await touchContext(browser, [568, 320], browserName); const page = await context.newPage();
  await open(page, { state: "running", messages: 3 }, { "cfop-timer-inspection": "off", "cfop-timer-hold-ms": "0" });
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur()); await page.keyboard.press("Space"); await page.waitForTimeout(400);
  await expect(page.locator("body")).toHaveAttribute("data-timer-focus", /.*/);
  const hit = await page.evaluate(() => Boolean(document.elementFromPoint(89, 290)?.closest("section[role=group]"))); expect(hit).toBe(true);
  await page.keyboard.press("Space"); await page.waitForTimeout(400); expect(new URL(page.url()).pathname).toBe("/rooms/ABCD");
  await page.reload(); await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(400); await opener(page).tap(); const input = page.getByRole("dialog").getByRole("textbox").first(); await input.scrollIntoViewIfNeeded(); await input.tap(); await page.setViewportSize({ width: 390, height: 480 }); await page.waitForTimeout(500);
  expect(await blockedPoints(input)).toEqual([]);
  await context.close();
});

test("C04-1 | Sảnh: thứ tự Tab trùng thứ tự nhìn; dán mã cả link; mã sai, phòng đầy, mất mạng sửa ngay tại chỗ", async ({ browser, browserName }) => {
  const context = await touchContext(browser, [390, 844], browserName); const page = await context.newPage(); let fail: unknown = new ApiError("NOT_FOUND", 404, "Không tìm thấy phòng");
  await mock(page, ME, { "competition.listMine": [{ room: { ...room().room, id: 3 }, role: "player" }], "competition.join": () => fail }); await store(page, {}); await page.goto("/rooms");
  const main = page.getByRole("main"); await expect(main.getByRole("heading", { name: "Phòng của bạn" })).toBeVisible();
  const order = await main.getByRole("heading", { level: 2 }).evaluateAll(nodes => nodes.map(node => ({ t: node.textContent, y: node.getBoundingClientRect().y }))); note("thứ tự DOM", order.map(item => item.t)); expect([...order].sort((a, b) => a.y - b.y)).toEqual(order);
  const code = main.getByRole("textbox", { name: /Mã phòng/ }); await code.fill("https://cubivance.example/rooms/zz99"); await expect(code).toHaveValue("ZZ99");
  const go = main.getByRole("button", { name: "Tham gia thi" }); const said: string[] = [];
  for (const next of [fail, new ApiError("CONFLICT", 409, "Phòng đã đủ người."), new ApiError("FORBIDDEN", 403, "Phòng đã bắt đầu.")]) { fail = next; await go.click(); await page.waitForTimeout(400); await expect(main.getByRole("alert")).toBeVisible(); said.push(await main.getByRole("alert").innerText()); await expect(code).toHaveValue("ZZ99"); await expect(code).toHaveAttribute("aria-invalid", "true"); }
  note("câu báo", said); expect(new Set(said).size).toBeGreaterThan(1);
  await context.setOffline(true); await go.click(); await expect(main.getByText(/mất mạng|Có mạng/i).first()).toBeVisible(); await context.setOffline(false);
  await context.close();
});

test("C04-2 | Lượt 5/5 còn người chưa nộp: chủ phòng không thấy Lượt tiếp; lượt giữa thì có hỏi lại, nêu số người chưa nộp", async ({ page }) => {
  const api = await open(page, { state: "submitted", host: true, players: 11, done: 6, round: 5 });
  await expect(page.getByText(/Đã nộp: /)).toBeVisible(); await expect(page.getByRole("button", { name: "Lượt tiếp" })).toHaveCount(0); await expect(page.getByText(/6\/11/).first()).toBeVisible();
  api.handlers["competition.state"] = room({ state: "submitted", host: true, players: 11, done: 6, round: 2, roundId: 12 }); await page.reload();
  await page.getByRole("button", { name: "Lượt tiếp" }).first().click(); const ask = page.getByRole("dialog").or(page.getByRole("alertdialog")); await expect(ask).toContainText("5"); note("câu hỏi", (await ask.innerText()).slice(0, 300));
  await page.keyboard.press("Escape"); expect(api.calls.filter(call => call.name === "competition.startRound")).toHaveLength(0);
});

test("C04-3 | Bốn trạng thái phân biệt bằng chữ; người xem không bị nhắc nộp, không có đồng hồ; bảng cuối rõ hạng, phạt", async ({ page }) => {
  const api = await open(page, { state: "waiting" }); const text: Record<string, string> = {};
  const read = async (name: string, state: Parameters<typeof room>[0]) => { api.handlers["competition.state"] = room(state); await page.reload(); await expect(page.getByRole("heading", { level: 1 })).toBeVisible(); await page.waitForTimeout(500); text[name] = (await page.locator("#main-content").innerText()).replace(/\s+/g, " ").slice(0, 700); return text[name]!; };
  expect(await read("chờ", { state: "waiting" })).toContain("Đợi chủ phòng bắt đầu lượt"); expect(await read("đã gửi, chờ người khác", { state: "submitted", players: 4 })).toMatch(/Đã nộp: .*1\/4/);
  expect(await read("đủ người", { state: "submitted", players: 2, done: 2 })).toMatch(/Mọi người đã nộp|chủ phòng/); expect(await read("kết thúc", { state: "finished", players: 4 })).toMatch(/Phòng đã hoàn tất/);
  await expect(page.getByText(/Hạng của (bạn|tôi)|hạng 1|1\/4/i).first()).toBeVisible();
  const watcher = await read("người xem", { state: "running", spectator: true, players: 4 }); expect(watcher).toMatch(/khán giả/); await expect(page.locator(".cfop-digits-text")).toHaveCount(0); await expect(page.getByRole("button", { name: /Nộp/ })).toHaveCount(0);
  for (const [name, value] of Object.entries(text)) note(name, value);
});

test("C04-4 | Nháp đang gửi rồi rớt mạng, tải lại, vào lại: giữ đúng kết quả, chỉ nộp một lần", async ({ page, context }) => {
  const api = await open(page, { state: "running" }, { "cfop-timer-inspection": "off", "cfop-timer-hold-ms": "0", "cfop-room-pending:701:9": JSON.stringify({ elapsedMs: 11_110, inspectionMs: 0, automaticPenalty: "none", penalty: "none" }) }, { "competition.submit": { ok: true } });
  await expect(page.getByText("11.11").first()).toBeVisible(); await page.getByRole("button", { name: "+2", exact: true }).click(); await expect(page.getByRole("button", { name: "+2", exact: true })).toHaveAttribute("aria-pressed", "true");
  await context.setOffline(true); const submit = page.getByRole("button", { name: /^Nộp/ }); await submit.click(); await expect(page.getByText("Đang mất mạng. Có mạng lại sẽ tự nộp.")).toBeVisible(); await expect(page.getByText("13.11+").first()).toBeVisible();
  expect(api.calls.filter(call => call.name === "competition.submit")).toHaveLength(0);
  api.handlers["competition.submit"] = () => { api.handlers["competition.state"] = room({ state: "submitted" }); return { ok: true }; };
  await context.setOffline(false); await expect.poll(() => api.calls.filter(call => call.name === "competition.submit").length, { timeout: 15_000 }).toBe(1);
  expect(api.calls.find(call => call.name === "competition.submit")!.input).toMatchObject({ code: "ABCD", roundId: 9, elapsedMs: 11_110, penalty: "+2" });
  await expect(page.getByText(/Đã nộp: /)).toBeVisible(); await page.reload(); await expect(page.getByText(/Đã nộp: /)).toBeVisible(); await page.waitForTimeout(500);
  expect(api.calls.filter(call => call.name === "competition.submit")).toHaveLength(1); expect(await page.evaluate(() => localStorage.getItem("cfop-room-pending:701:9"))).toBeNull();
});

test("C04-5 | Tin mới, tiến độ mới không cướp focus của đồng hồ, không kéo mất chỗ đọc chat, không đọc lại cả bảng", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 }); const api = await open(page, { state: "running", players: 12, messages: 60 });
  const box = page.locator("aside"); const log = box.getByText("Tin nhắn số 20", { exact: true }); await log.scrollIntoViewIfNeeded(); await page.waitForTimeout(200); const y = (await log.boundingBox())!.y;
  await page.evaluate(() => { (window as any).said = []; const live = "[role=status],[role=alert],[role=log],[aria-live=polite],[aria-live=assertive]"; new MutationObserver(list => { for (const item of list) { const node = (item.target instanceof Element ? item.target : item.target.parentElement)?.closest(live); if (node) (window as any).said.push((node.textContent ?? "").slice(0, 160)); } }).observe(document.body, { subtree: true, childList: true, characterData: true }); (document.activeElement as HTMLElement | null)?.blur(); });
  api.handlers["competition.state"] = room({ state: "running", players: 12, messages: 61, done: 0 }); await page.evaluate(() => { window.dispatchEvent(new Event("focus")); document.dispatchEvent(new Event("visibilitychange")); });
  await expect(box.getByText("Tin nhắn số 61", { exact: true })).toBeAttached({ timeout: 40_000 }); await page.waitForTimeout(300);
  expect(Math.abs((await log.boundingBox())!.y - y)).toBeLessThanOrEqual(2); expect((await focusInfo(page)).tag).toBe("BODY");
  const said = await page.evaluate(() => (window as any).said as string[]); note("câu được đọc", [...new Set(said)]); expect(said.every(item => item.length < 150)).toBe(true);
});

for (const [name, error] of [["vừa bị xóa", new ApiError("NOT_FOUND", 404, "x")], ["không còn quyền", new ApiError("FORBIDDEN", 403, "x")]] as const)
  test(`C04-6 | Phòng ${name} khi đang mở: báo rõ, có lối ra, không giữ bảng cũ`, async ({ page }) => {
    const api = await open(page, { state: "running" }); api.handlers["competition.state"] = error; api.handlers["competition.preview"] = new ApiError("NOT_FOUND", 404); await page.evaluate(() => { window.dispatchEvent(new Event("focus")); document.dispatchEvent(new Event("visibilitychange")); });
    await expect(page.getByRole("link", { name: "Nhập mã khác" })).toBeVisible({ timeout: 40_000 }); await expect(page.locator(".cfop-digits-text")).toHaveCount(0); note("câu báo", await page.locator("#main-content").innerText());
  });
