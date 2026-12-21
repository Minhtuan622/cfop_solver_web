import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

const BASE = process.env.BASE || "http://127.0.0.1:3000";
const OUT = process.env.SHOT_OUT || "shots";
const MODE = process.env.SHOT_MODE || "after";
mkdirSync(OUT, { recursive: true });

const me = { id: 1, isAdmin: false, email: "demo@example.test", displayName: "Nguyễn Minh Tuấn", bio: "", avatarUrl: "", goalMs: null, wcaId: null, createdAt: "2026-01-01T00:00:00.000Z", lastSignedIn: "2026-01-01T00:00:00.000Z" };
const AV = (bg, fg = "#fff", ch = "") => "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="${bg}"/><circle cx="32" cy="26" r="12" fill="${fg}" opacity=".9"/><rect x="12" y="42" width="40" height="22" rx="11" fill="${fg}" opacity=".9"/></svg>`);
const row = (accountId, displayName, elapsedMs, penalty = "none", avatarUrl = null, days = 1) => ({ accountId, displayName, avatarUrl, elapsedMs, penalty, days });
const ALL = [
  row(31, "Hoàng Gia Bảo", 6890, "none", AV("#5e35b1")),
  row(2, "Trần Gia Huy", 8120, "none", AV("#00897b")),
  row(32, "Đinh Khánh An", 8840),
  row(5, "Phạm Quốc Anh", 9310, "none", AV("#f4511e")),
  row(33, "Lâm Tuấn Kiệt", 9950, "+2"),
  row(1, "Nguyễn Minh Tuấn", 10870),
  row(34, "Mai Thu Hà", 11420, "none", AV("#3949ab")),
  row(4, "Lê Bảo Ngọc", 12650, "none", AV("#c0ca33")),
];
const FRIENDS = new Set([1, 2, 4, 5]);
const board = input => {
  const rows = input.scope === "friends" ? ALL.filter(r => FRIENDS.has(r.accountId)) : ALL;
  const top = rows.map((r, i) => ({ ...r, rank: i + 1 }));
  return { dateKey: "2026-12-21", period: input.period ?? "day", total: input.scope === "friends" ? top.length : 37, top, myRank: top.find(r => r.accountId === 1)?.rank ?? null, scope: input.scope ?? "all" };
};
const NO = { following: false, followPending: false, followsYou: false, friend: false, requestSent: false, requestReceived: false, blockedByMe: false, blockedByThem: false };
const DATA = {
  "cfopAccount.me": () => me,
  "social.profile": input => input.accountId === 1 ? ({ id: 1, displayName: me.displayName, avatarUrl: "", isPrivate: false, self: true, limited: false, relation: NO, canMessage: false, bio: "", wcaId: null, province: "ho-chi-minh", createdAt: "2026-01-01T00:00:00.000Z", counts: { followers: 37, following: 25, friends: 18 }, mutual: null }) : ({ id: 2, displayName: "Trần Gia Huy", avatarUrl: AV("#00897b"), isPrivate: false, self: false, limited: false, relation: { ...NO, friend: true, following: true, followsYou: true }, canMessage: true, bio: "Sub-10 3x3, đang tập 3x3 OH", wcaId: null, province: "ho-chi-minh", createdAt: "2026-03-01T00:00:00.000Z", counts: { followers: 128, following: 64, friends: 41 }, mutual: { friendCount: 2, friends: [{ id: 4, displayName: "Lê Bảo Ngọc", avatarUrl: AV("#c0ca33") }, { id: 5, displayName: "Phạm Quốc Anh", avatarUrl: AV("#f4511e") }], groupCount: 0, groups: [] } }),
  "social.stats": () => ({ bests: [
    { eventId: "333", singleMs: 7840, averageMs: 9620 },
    { eventId: "222", singleMs: 1930, averageMs: 3410 },
    { eventId: "333oh", singleMs: 15280, averageMs: 18900 },
    { eventId: "444", singleMs: 41250, averageMs: 46830 },
    { eventId: "pyram", singleMs: 2810, averageMs: null },
  ], daily: { streak: 9, bestStreak: 23, totalDays: 57 } }),
  "feed.account": input => input.accountId === 1 ? ({ posts: [{ id: 201, author: { id: 1, displayName: me.displayName, avatarUrl: "", wcaId: null, isPrivate: false }, achievement: { kind: "text" }, text: "Sáng nay tập 3x3 OH, ao5 sub 20 rồi #3x3OH", createdAt: new Date(Date.now() - 7200_000).toISOString(), likeCount: 6, commentCount: 2, likedByMe: false, mine: true, canEdit: true, canDelete: true, canPin: true }], nextCursor: null }) : ({ posts: [{ id: 101, author: { id: 2, displayName: "Trần Gia Huy", avatarUrl: AV("#00897b"), wcaId: null, isPrivate: false }, achievement: { kind: "text" }, text: "Hôm nay tập F2L không nhìn, chậm mà chắc.", createdAt: new Date(Date.now() - 3600_000).toISOString(), likeCount: 4, commentCount: 1, likedByMe: false, mine: false }], nextCursor: null }),
};
async function mock(page) {
  await page.route("**/api/trpc/**", async route => {
    const req = route.request();
    const url = new URL(req.url());
    const names = url.pathname.replace(/^.*\/api\/trpc\//, "").split(",");
    const inputs = req.method() === "GET" ? JSON.parse(url.searchParams.get("input") || "{}") : JSON.parse(req.postData() || "{}");
    const out = names.map((name, i) => {
      const input = inputs[i]?.json ?? inputs[i] ?? {};
      if (DATA[name]) return { result: { data: { json: DATA[name](input) } } };
      return { result: { data: { json: null } } };
    });
    await route.fulfill({ contentType: "application/json", body: JSON.stringify(out) });
  });
}

const browser = await chromium.launch();
async function shot(file, path, { phone = false, before } = {}) {
  const ctx = await browser.newContext(phone
    ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }
    : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await ctx.addInitScript(() => localStorage.setItem("cfop-language", "vi"));
  const page = await ctx.newPage();
  await mock(page);
  await page.goto(`${BASE}${path}`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(4000);
  if (before) await before(page);
  await page.screenshot({ path: `${OUT}/${MODE}-${file}`, fullPage: false });
  console.log(`ok ${MODE}-${file}`);
  await ctx.close();
}
await shot("profile-desk.png", "/community/u/2");
await shot("profile-phone.png", "/community/u/2", { phone: true, before: async page => { await page.getByText(MODE === "after" ? "Thành tích trên CFOP Solver Studio" : "Người theo dõi").first().scrollIntoViewIfNeeded().catch(() => {}); await page.evaluate(() => window.scrollBy(0, 120)); await page.waitForTimeout(600); } });
await shot("myprofile-desk.png", "/profile");
await shot("myprofile-phone.png", "/profile", { phone: true, before: async page => { await page.getByText(MODE === "after" ? "Hoạt động" : "Đồng bộ").last().scrollIntoViewIfNeeded().catch(() => {}); await page.waitForTimeout(600); } });
await shot("self-link-desk.png", "/community/u/1");
await browser.close();
