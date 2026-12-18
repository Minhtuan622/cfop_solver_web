import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

const BASE = "http://127.0.0.1:3000";
const OUT = process.env.SHOT_OUT || "shots";
const MODE = process.env.SHOT_MODE || "after";
mkdirSync(OUT, { recursive: true });

const NO = { following: false, followPending: false, followsYou: false, friend: false, requestSent: false, requestReceived: false, blockedByMe: false, blockedByThem: false };
const p = (id, displayName, extra = {}) => ({ id, displayName, avatarUrl: null, wcaId: null, isPrivate: false, ...extra });
const me = { id: 1, isAdmin: false, email: "demo@example.test", displayName: "Nguyễn Minh Tuấn", bio: "CFOP speedcuber", avatarUrl: "", goalMs: null, wcaId: "2019NGUY01", createdAt: "2026-01-01T00:00:00.000Z", lastSignedIn: "2026-01-01T00:00:00.000Z" };
const ago = minutes => new Date(Date.now() - minutes * 60_000).toISOString();
const A = (elapsedMs, penalty = "none") => ({ elapsedMs, penalty });
const R = (like, haha = 0, wow = 0) => ({ like, haha, wow });
const post = (id, author, achievement, extra = {}) => {
  const reactions = extra.reactions ?? R(0);
  return {
    id, author, achievement, text: "", images: [], createdAt: ago(30), editedAt: null,
    likeCount: reactions.like + reactions.haha + reactions.wow, reactions, myReaction: null, likedByMe: false,
    commentCount: 0, poll: null, mine: false, canEdit: false, canDelete: false, ...extra,
    ...(extra.myReaction ? { likedByMe: true } : {}),
  };
};
const huy = p(2, "Trần Gia Huy", { wcaId: "2018TRAN05" });
const ngoc = p(4, "Lê Bảo Ngọc");
const anh = p(5, "Phạm Quốc Anh", { wcaId: "2021PHAM02" });
const vy = p(7, "Vũ Thảo Vy");

const SOLVE = {
  kind: "solve", eventId: "333", elapsedMs: 9870, penalty: "none",
  scramble: "R2 D' B2 U2 L2 F2 D R2 U' F2 R2 B' L' U2 F' R' D' F L' U",
  solution: "y' D' R' F R D2 U R U' R' L' U L U2 R U R' y' U R' U' R U' L U L' R U R' U' R U R' U' F R U R' U' F' U2 R U R' U' R' F R2 U' R' U' R U R' F'",
  moves: 54, splits: [{ phase: "cross", ms: 1420 }, { phase: "f2l", ms: 5130 }, { phase: "oll", ms: 1610 }, { phase: "pll", ms: 1710 }],
};
const POSTS = [
  post(100, p(1, "Nguyễn Minh Tuấn"), { kind: "text" }, {
    text: "Cuối tuần CLB tập gì đây mọi người?", createdAt: ago(5), mine: true, canEdit: true, canDelete: true, reactions: R(3, 1, 0), commentCount: 4,
    poll: { options: [{ id: 1, label: "3x3 OH", votes: 9 }, { id: 2, label: "Megaminx", votes: 3 }, { id: 3, label: "Blind 3x3", votes: 5 }], totalVotes: 17, myOptionId: 1 },
  }),
  post(101, huy, SOLVE, { text: "Lần giải đẹp nhất tuần, F2L trơn tru ghê", createdAt: ago(55), reactions: R(12, 4, 7), myReaction: "wow", commentCount: 3 }),
  post(102, ngoc, { kind: "pb", record: "single", eventId: "333oh", valueMs: 14870 }, { text: "Sub 15 3x3 OH rồi nè", createdAt: ago(180), reactions: R(8, 0, 2) }),
];

const DATA = {
  "cfopAccount.me": () => me,
  "feed.home": () => ({ posts: POSTS, nextCursor: null }),
  "feed.explore": () => ({ posts: POSTS, nextCursor: null }),
  "feed.comments": () => ({ comments: [
    { id: 1, postId: 101, content: "Ghê vậy, cross 4 bước luôn", mentions: [], createdAt: ago(40), editedAt: null, author: ngoc, mine: false, canEdit: false, canDelete: false },
    { id: 2, postId: 101, content: "@Phạm Quốc Anh vào xem scramble này nè, thử xem anh ra bao nhiêu", mentions: [{ id: 5, name: "Phạm Quốc Anh" }], createdAt: ago(25), editedAt: null, author: huy, mine: false, canEdit: false, canDelete: false },
    { id: 3, postId: 101, content: "@Trần Gia Huy cuối tuần qua CLB tập chung không?", mentions: [{ id: 2, name: "Trần Gia Huy" }], createdAt: ago(12), editedAt: null, author: me, mine: true, canEdit: true, canDelete: true },
  ], nextCursor: null }),
  "feed.mentionCandidates": () => ({ people: [anh, p(8, "Phan Anh Khoa"), p(9, "Phùng Bảo Châu")] }),
  "social.overview": () => ({ friends: [], following: [], followers: [], incomingFriendRequests: [], outgoingFriendRequests: [], followRequests: [] }),
  "social.suggestions": () => [],
  "groups.get": () => ({ id: 1, name: "CLB Rubik Sài Gòn", description: "Câu lạc bộ giao lưu cuối tuần ở quận 3.", joinPolicy: "open", memberCount: 48, createdAt: "2026-06-01T00:00:00.000Z", myRole: "member", canRead: true, invited: false }),
  "groups.members": () => [{ person: anh, role: "owner", joinedAt: ago(9000) }, { person: me, role: "member", joinedAt: ago(5000) }],
  "groups.leaderboard": input => ({ eventId: input.eventId ?? "333", type: input.type ?? "single", memberCount: 5, rows: [
    { rank: 1, person: anh, valueMs: 7840, isMe: false },
    { rank: 2, person: huy, valueMs: 9120, isMe: false },
    { rank: 3, person: me, valueMs: 11530, isMe: true },
  ] }),
  "groups.ohWeek": () => {
    const monday = new Date(); monday.setUTCHours(0, 0, 0, 0); monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
    return {
      weekStart: monday.toISOString().slice(0, 10),
      endsAt: new Date(monday.getTime() + 7 * 86_400_000).toISOString(),
      scrambles: [
        "D2 F2 U' B2 R2 U F2 D L2 U2 R' B' D2 F L' U' B' R2 D2 F'",
        "R' U2 L2 D2 F2 R B2 R' U2 R F2 U' B L2 F' D R F' U2",
        "B2 D' F2 L2 U B2 D2 F2 U' R2 U2 R F' L D' B U2 L' F2 R2",
        "U F2 D' L2 U' B2 U2 L2 U F2 R' D B' U L' F D2 R' B2 U'",
        "L2 U2 F' R2 B U2 F' L2 F2 D2 R2 U R' D2 B' L F' D' R U2",
      ],
      member: true,
      mine: { attempts: [A(15210), A(14870), A(16930), A(0, "DNF"), A(15550)], averageMs: 15880, bestMs: 14870, rank: 3 },
      total: 9,
      rows: [
        { rank: 1, person: anh, isMe: false, attempts: [A(11230), A(12010), A(10870), A(11950), A(12440)], averageMs: 11730, bestMs: 10870 },
        { rank: 2, person: huy, isMe: false, attempts: [A(13420), A(12880), A(14010), A(13150), A(13760)], averageMs: 13440, bestMs: 12880 },
        { rank: 3, person: me, isMe: true, attempts: [A(15210), A(14870), A(16930), A(0, "DNF"), A(15550)], averageMs: 15880, bestMs: 14870 },
        { rank: 4, person: ngoc, isMe: false, attempts: [A(17120), A(16480), A(18050), A(17330), A(16920)], averageMs: 17120, bestMs: 16480 },
      ],
    };
  },
  "feed.group": () => ({ posts: [], nextCursor: null }),
  "chat.unreadCount": () => 0,
  "chat.conversations": () => [],
  "notifications.unreadCount": () => 0,
  "notifications.list": () => [],
  "competition.listMine": () => [],
};

async function realOne(name, input, method, headers) {
  const url = `${BASE}/api/trpc/${name}?batch=1` + (method === "GET" ? `&input=${encodeURIComponent(JSON.stringify({ 0: input }))}` : "");
  const res = await fetch(url, { method, headers: { "content-type": "application/json", cookie: headers.cookie ?? "" }, body: method === "GET" ? undefined : JSON.stringify({ 0: input }) });
  try { return (await res.json())[0]; } catch { return { error: { json: { message: "x", code: -32603, data: { code: "INTERNAL_SERVER_ERROR", httpStatus: 500 } } } }; }
}

async function mock(page) {
  await page.route("**/api/trpc/**", async route => {
    const req = route.request();
    const url = new URL(req.url());
    const names = url.pathname.replace(/^.*\/api\/trpc\//, "").split(",");
    const inputs = req.method() === "GET" ? JSON.parse(url.searchParams.get("input") || "{}") : JSON.parse(req.postData() || "{}");
    const out = [];
    for (const [i, name] of names.entries()) {
      const input = inputs[i]?.json ?? inputs[i];
      if (DATA[name]) out.push({ result: { data: { json: DATA[name](input ?? {}) } } });
      else out.push(await realOne(name, inputs[i], req.method(), req.headers()));
    }
    await route.fulfill({ contentType: "application/json", body: JSON.stringify(out) });
  });
}

const browser = await chromium.launch();
async function shot(file, path, { phone = false, before, full = false } = {}) {
  const ctx = await browser.newContext(phone
    ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }
    : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await ctx.addInitScript(() => localStorage.setItem("cfop-language", "vi"));
  const page = await ctx.newPage();
  await mock(page);
  await page.goto(`${BASE}${path}`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(3500);
  try { if (before) await before(page); } catch (error) { console.log(`! ${file}: ${error.message}`); }
  await page.screenshot({ path: `${OUT}/${MODE}-${file}`, fullPage: full });
  console.log(`✓ ${MODE}-${file}`);
  await ctx.close();
}
const scrollTo = text => async page => {
  await page.getByText(text).first().scrollIntoViewIfNeeded().catch(() => {});
  await page.evaluate(() => window.scrollBy(0, -90));
  await page.waitForTimeout(600);
};
const openComments = async page => {
  await page.getByText("Lần giải đẹp nhất tuần").first().scrollIntoViewIfNeeded().catch(() => {});
  await page.getByRole("button", { name: /^Bình luận/ }).nth(1).click().catch(() => {});
  await page.waitForTimeout(1500);
  await page.getByText("cuối tuần qua CLB tập chung").first().scrollIntoViewIfNeeded().catch(() => {});
  await page.evaluate(() => window.scrollBy(0, 150));
  await page.waitForTimeout(500);
};
const typeMention = async page => {
  await openComments(page);
  const box = page.getByPlaceholder("Viết bình luận, gõ @ để nhắc bạn bè").first();
  await box.scrollIntoViewIfNeeded();
  await box.click();
  await box.pressSequentially("Hay quá @Ph", { delay: 40 });
  await page.waitForTimeout(1500);
  await box.scrollIntoViewIfNeeded().catch(() => {});
  await page.evaluate(() => window.scrollBy(0, 160));
  await page.waitForTimeout(400);
};
const ranking = async page => {
  await page.getByRole("tab", { name: "Xếp hạng" }).click().catch(() => {});
  await page.waitForTimeout(1800);
};

await shot("phone-feed.png", "/community", { phone: true });
await shot("desk-feed.png", "/community");
await shot("phone-solve.png", "/community", { phone: true, before: scrollTo("Lần giải đẹp nhất tuần") });
await shot("phone-comments.png", "/community", { phone: true, before: openComments });
await shot("phone-group-ranking.png", "/community/g/1", { phone: true, before: ranking });
await shot("desk-group-ranking.png", "/community/g/1", { before: ranking });
if (MODE === "after") {
  await shot("phone-mention-typing.png", "/community", { phone: true, before: typeMention });
  await shot("phone-group-ranking-full.png", "/community/g/1", { phone: true, before: ranking, full: true });
}
await browser.close();
