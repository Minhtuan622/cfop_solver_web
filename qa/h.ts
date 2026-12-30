import { test as base, expect, type Browser, type BrowserContext, type BrowserContextOptions, type Locator, type Page } from "@playwright/test";
export { expect, type Page, type Locator };
/** WebKit và Firefox báo lỗi khi goto đè lên một lần chuyển trang còn dang dở: chờ rồi mở lại một lần. */
export const test = base.extend({ page: async ({ page }, use) => { const go = page.goto.bind(page); page.goto = async (url, options) => { try { return await go(url, options); } catch (error) { if (!/interrupted|ABORTED/.test(String(error))) throw error; await page.waitForTimeout(800); return go(url, options); } }; const again = page.reload.bind(page); page.reload = async options => { try { return await again(options); } catch (error) { if (!/interrupted|ABORTED/.test(String(error))) throw error; await page.waitForTimeout(800); return again(options); } }; await use(page); } });

export type Size = readonly [number, number];
export const ME = {
  id: 701, email: "qa@example.test", displayName: "QA Cuber", bio: "", avatarUrl: "", goalMs: null, wcaId: null, isAdmin: false,
  createdAt: "2026-01-01T00:00:00.000Z", lastSignedIn: "2026-12-01T00:00:00.000Z",
};

/** Lỗi tRPC giả. */
export class ApiError {
  constructor(readonly code: string, readonly httpStatus: number, readonly message = "E2E") {}
}
export type Handlers = Record<string, unknown | ((input: any) => unknown)>;
export type Call = { name: string; input: any };

const DEFAULTS: Handlers = {
  "cfopAccount.wca.oauthStatus": { configured: false },
  "cfopAccount.cloudState.get": null,
  "cfopAccount.cloudState.save": { revision: 1, updatedAt: "2026-12-27T00:00:00.000Z" },
  "cfopAccount.background.get": { updatedAt: null, image: null },
  "cfopAccount.storageStatus": { enabled: false },
  "push.config": { enabled: false, publicKey: null, native: { android: false, ios: false } },
  "notifications.unreadCount": 0, "chat.unreadCount": 0,
  "notifications.list": [], "chat.conversations": [], "alerts.feed": [], "groups.mine": [], "groups.events": [], "awards.forAccount": [], "podium.badges": [],
  "competition.listMine": [], "competition.history": [],
  "competition.leaderboard": { startAt: "2026-12-28T00:00:00.000Z", endAt: "2027-01-03T00:00:00.000Z", players: [], mine: null },
  "feed.account": { posts: [], nextCursor: null }, "feed.explore": { posts: [], nextCursor: null }, "feed.saved": { posts: [], nextCursor: null },
  "feed.friends": { posts: [], nextCursor: null }, "feed.list": { posts: [], nextCursor: null }, "feed.top": { posts: [] }, "feed.trendingTags": { tags: [] },
  "feed.group": { posts: [], nextCursor: null }, "feed.tag": { posts: [], nextCursor: null }, "feed.comments": { comments: [], nextCursor: null },
  "social.privacy": { province: "", isPrivate: false, messagePolicy: "everyone", activityVisibility: "everyone", autoPostAchievements: true },
};

/** Chặn mọi tRPC; `handlers` sửa được giữa chừng. `me` null là khách. */
export async function mock(target: Page | BrowserContext, me: unknown, handlers: Handlers = {}) {
  const state = { me, handlers: handlers as Handlers, calls: [] as Call[], delay: {} as Record<string, number>, offline: false };
  await target.route(/\/(api\/competition\/events|api\/chat\/events)/, route => route.fulfill({ status: 204 }));
  await target.route("**/api/trpc/**", async route => {
    if (state.offline) return route.abort("internetdisconnected");
    const request = route.request();
    const url = new URL(request.url());
    const names = decodeURIComponent(url.pathname.replace("/api/trpc/", "")).split(",");
    const batch = url.searchParams.has("batch");
    const raw = request.method() === "POST" ? request.postData() : url.searchParams.get("input");
    const inputs = raw ? JSON.parse(raw) : {};
    const wait = Math.max(0, ...names.map(name => state.delay[name] ?? 0));
    if (wait) await new Promise(resolve => setTimeout(resolve, wait));
    const results = names.map((name, index) => {
      const input = (batch ? inputs[String(index)] : inputs)?.json;
      state.calls.push({ name, input });
      const source = name === "cfopAccount.me" ? state.me : name in state.handlers ? state.handlers[name] : DEFAULTS[name] ?? null;
      let value = typeof source === "function" ? (source as (value: unknown) => unknown)(input) : source;
      if (value instanceof ApiError)
        return { error: { json: { message: value.message, code: -32603, data: { code: value.code, httpStatus: value.httpStatus } } } };
      return { result: { data: { json: value } } };
    });
    await route.fulfill({ contentType: "application/json", body: JSON.stringify(batch ? results : results[0]) }).catch(() => undefined);
  });
  return state;
}

export async function store(target: Page | BrowserContext, values: Record<string, string>) {
  await target.addInitScript(entries => {
    if (sessionStorage.getItem("qa-seeded")) return;
    sessionStorage.setItem("qa-seeded", "1");
    for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, value);
  }, { "cfop-language": "vi", ...values });
}

export type Solve = { id?: string; ms: number; penalty?: string; eventId?: string; sessionId?: string; at?: number } & Record<string, unknown>;
export const history = (solves: Solve[], now = Date.now()) => JSON.stringify(solves.map(({ ms, at, ...rest }, index) => ({
  id: `s${index}`, eventId: "333", input: "R U R' U'", inputKind: "scramble", inspectionMs: 0, moves: 0, solution: "", note: "", tags: [], phaseSplits: [],
  source: "manual", penalty: "none", createdAt: at ?? now - (index + 1) * 60_000, elapsedMs: ms, ...rest,
})));
export const solvesOf = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem("cfop-solve-history-v1") ?? "[]") as any[]).filter(item => !item.deletedAt));

export const touchContext = (browser: Browser, [width, height]: Size, engine: string, extra: BrowserContextOptions = {}) =>
  browser.newContext({ viewport: { width, height }, hasTouch: true, ...(engine === "firefox" ? {} : { isMobile: true }), locale: "vi-VN", timezoneId: "Asia/Ho_Chi_Minh", serviceWorkers: "block", bypassCSP: true, baseURL: "http://127.0.0.1:3105", ...extra });
export const mouseContext = (browser: Browser, [width, height]: Size, extra: BrowserContextOptions = {}) =>
  browser.newContext({ viewport: { width, height }, locale: "vi-VN", timezoneId: "Asia/Ho_Chi_Minh", serviceWorkers: "block", bypassCSP: true, baseURL: "http://127.0.0.1:3105", ...extra });

export const TIMER = { "cfop-timer-event": "333", "cfop-timer-inspection": "off", "cfop-timer-hold-ms": "0" };
export async function openTimer(page: Page, values: Record<string, string> = {}, { path = "/timer", clock = true } = {}) {
  if (clock) await page.clock.install({ time: new Date("2026-12-29T03:00:00Z") });
  await store(page, { ...TIMER, ...values });
  await page.goto(path);
  await expect(page.locator(".cfop-digits-text").first()).toBeVisible({ timeout: 30_000 });
  if (!clock) return;
  // Đề đã có thì mới dừng đồng hồ giả: từ đây thời gian chỉ chạy khi test bảo.
  await page.waitForTimeout(700);
  await page.clock.pauseAt(new Date("2026-12-29T03:10:00Z"));
}
/** Bật ghi mốc CFOP trong Tùy chọn. */
export async function enableSplits(page: Page) {
  await page.getByRole("button", { name: "Tùy chọn", exact: true }).click();
  await page.getByRole("radio", { name: "Bật ghi mốc" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
}
export const tick = (page: Page, ms: number) => page.clock.runFor(ms);

/** Ghi số đo vào báo cáo. */
export const note = (type: string, description: unknown) =>
  base.info().annotations.push({ type, description: typeof description === "string" ? description : JSON.stringify(description) });
export const setFont = (page: Page, percent: number) => page.evaluate(size => { document.documentElement.style.fontSize = `${size}%`; }, percent);

export const focusInfo = (page: Page) => page.evaluate(() => {
  const node = document.activeElement as HTMLElement | null;
  if (!node || node === document.body) return { tag: "BODY", name: "", inClock: false, inMain: false, inDialog: false, visible: false, hit: false };
  const box = node.getBoundingClientRect();
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  const hit = document.elementFromPoint(x, y);
  let opacity = 1;
  for (let at: HTMLElement | null = node; at; at = at.parentElement) opacity *= Number(getComputedStyle(at).opacity);
  return {
    tag: node.tagName, name: (node.getAttribute("aria-label") || node.textContent || "").trim().slice(0, 60),
    inClock: Boolean(node.closest("section[role=group]")?.querySelector("[role=timer]")),
    inMain: Boolean(node.closest("#main-content")), inDialog: Boolean(node.closest("[role=dialog],[role=alertdialog]")),
    visible: box.width > 0 && box.height > 0 && opacity > 0.05, hit: Boolean(hit && (node.contains(hit) || hit.contains(node) && hit === node)),
  };
});

/** Số điểm (tâm và bốn điểm cách mép `inset`) nhận đúng phần tử; trả về phần bị che. */
export const blockedPoints = (target: Locator, inset = 6) => target.evaluate((element, gap) => {
  const box = element.getBoundingClientRect();
  const points = [[box.width / 2, box.height / 2], [gap, box.height / 2], [box.width - gap, box.height / 2], [box.width / 2, gap], [box.width / 2, box.height - gap]];
  return points.map(([x, y]) => [box.left + x!, box.top + y!] as const).filter(([x, y]) => !element.contains(document.elementFromPoint(x, y)))
    .map(([x, y]) => { const hit = document.elementFromPoint(x, y); return `(${Math.round(x)},${Math.round(y)}) → ${hit ? `${hit.tagName}.${String(hit.getAttribute("class")).slice(0, 50)}` : "ngoài màn"}`; });
}, inset);
export const centerHit = (target: Locator) => target.evaluate(element => {
  const box = element.getBoundingClientRect();
  return element.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
});
/** Phần của phần tử bị tổ tiên cắt hoặc ra ngoài khung nhìn theo chiều ngang (px). */
export const cutX = (target: Locator) => target.evaluate(element => {
  const box = element.getBoundingClientRect();
  let worst = Math.max(0, -box.left, box.right - innerWidth);
  for (let at = element.parentElement; at && at !== document.body; at = at.parentElement) {
    if (getComputedStyle(at).overflowX === "visible") continue;
    const edge = at.getBoundingClientRect();
    worst = Math.max(worst, edge.left - box.left, box.right - edge.right);
  }
  return Math.round(worst * 10) / 10;
});
/** Chữ tràn trong chính nó hoặc trong con. */
export const digits = (page: Page) => page.locator(".cfop-digits-text").first().evaluate(node => {
  const box = node.getBoundingClientRect();
  const section = node.closest("section")!.getBoundingClientRect();
  return { text: node.textContent ?? "", left: box.left, right: box.right, top: box.top, bottom: box.bottom, height: box.height, w: innerWidth, h: innerHeight, sl: section.left, sr: section.right, font: parseFloat(getComputedStyle(node).fontSize), lines: Math.round(box.height / parseFloat(getComputedStyle(node).fontSize) / 0.8) > 2 || new Set(Array.from(node.childNodes).map(child => { const range = document.createRange(); range.selectNode(child); return Math.round(range.getBoundingClientRect().bottom / 12); })).size > 2 ? 2 : 1 };
});
/** Vuốt thật bằng CDP (chỉ Chromium). */
export async function swipe(page: Page, from: Size, to: Size, steps = 8) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: from[0], y: from[1] }] });
  for (let i = 1; i <= steps; i += 1)
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: from[0] + ((to[0] - from[0]) * i) / steps, y: from[1] + ((to[1] - from[1]) * i) / steps }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await cdp.detach();
}
export const chromiumOnly = (engine: string, why: string) => base.skip(engine !== "chromium", `Chỉ Chromium: ${why}`);
/** Mọi sự kiện focus rơi vào tiêu đề, để đếm số lần trình đọc nghe thấy đích. */
export const docOverflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
export const pushPath = (page: Page, path: string) => page.evaluate(next => window.history.pushState(null, "", next), path);
