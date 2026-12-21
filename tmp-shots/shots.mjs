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
const DATA = {
  "cfopAccount.me": () => me,
  "daily.today": () => ({ dateKey: "2026-12-21", weekStart: "2026-12-21", events: ["333", "222", "444", "333oh", "pyram", "skewb"].map(eventId => ({ eventId, mine: eventId === "333" ? { elapsedMs: 10870, penalty: "none" } : null })) }),
  "daily.scramble": () => ({ dateKey: "2026-12-21", scramble: "R2 U' F2 D B2 U2 R2 D' L2 F2 U' R' F' L D2 B' U R' F2 D'" }),
  "daily.leaderboard": board,
  "daily.me": () => ({ streak: 6, bestStreak: 14, totalDays: 41, recent: [] }),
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
const friendsTab = async page => { await page.getByRole("tab", { name: "Bạn bè" }).first().click().catch(() => {}); await page.waitForTimeout(1200); };
const openBoard = async page => {
  await page.getByRole("button", { name: /Bảng xếp hạng/ }).first().tap().catch(() => {});
  await page.waitForTimeout(800);
};
await shot("daily-desk.png", "/daily");
if (MODE === "after") await shot("daily-desk-friends.png", "/daily", { before: friendsTab });
await shot("daily-phone-board.png", "/daily", { phone: true, before: async page => { await openBoard(page); await page.getByRole("tablist", { name: "Phạm vi bảng xếp hạng" }).scrollIntoViewIfNeeded().catch(() => {}); await page.waitForTimeout(500); } });
if (MODE === "after") await shot("daily-phone-friends.png", "/daily", { phone: true, before: async page => { await openBoard(page); await page.getByRole("tab", { name: "Bạn bè" }).tap().catch(() => {}); await page.waitForTimeout(1200); await page.getByRole("tablist", { name: "Phạm vi bảng xếp hạng" }).scrollIntoViewIfNeeded().catch(() => {}); await page.waitForTimeout(500); } });
await browser.close();
