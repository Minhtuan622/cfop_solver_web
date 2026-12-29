// Máy chủ giả cho đợt thử thiết bị: phục vụ dist/public và trả lời tRPC bằng dữ liệu dựng sẵn.
import { createServer } from "node:http";
import { readFileSync, existsSync, statSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import path from "node:path";
const ROOT = path.resolve(process.argv[2] ?? "dist/public");
const PORT = Number(process.env.PORT ?? 4173);
const state = { user: false, competition: "ok", mine: null, saved: [1, 2, 3], offline: false };
const log = [];
const account = { id: 731, email: "fixture@example.test", displayName: "Tài khoản thử", avatarUrl: "", bio: "", goalMs: null, wcaId: null, isAdmin: false, createdAt: "2026-08-27T00:00:00.000Z", lastSignedIn: "2026-08-27T00:00:00.000Z" };
const LONG_NAME = "Câu lạc bộ Rubik thành phố Hồ Chí Minh và các tỉnh lân cận mùa giải cuối năm";
const post = (id, extra = {}) => ({ id, author: { id: 900 + id, displayName: `Người viết ${id}`, avatarUrl: null }, achievement: { kind: "text" }, text: `Bài số ${id}. Hôm nay tập F2L.`, images: [], createdAt: "2026-12-20T00:00:00.000Z", editedAt: null, likeCount: 12, reactions: { like: 10, haha: 1, wow: 1 }, myReaction: null, commentCount: 3, likedByMe: false, poll: null, mine: false, canEdit: false, canDelete: false, saved: false, canShare: true, shared: null, group: null, mentions: [], ...extra });
const comment = { id: 1, parentId: null, author: { id: 950, displayName: "Người bình luận", avatarUrl: null }, content: "Hay quá", mentions: [], createdAt: "2026-12-21T00:00:00.000Z", editedAt: null, likeCount: 0, likedByMe: false, mine: false, canEdit: false, canDelete: false };
const message = (id, content) => ({ id, author: { id: 950, displayName: "Lan", avatarUrl: "" }, content, hidden: false, recalled: false, image: null, createdAt: "2026-12-21T00:00:00.000Z", mine: false, reactions: { like: 0, haha: 0, wow: 0 }, myReaction: null, replyTo: null, mentions: [], mentionsMe: false, pinned: false, forwarded: false, edited: false, canEdit: false });
const conversation = id => ({ id, kind: "direct", person: { id: 900 + id, displayName: "Lan", avatarUrl: "", wcaId: null, isPrivate: false, canSend: true }, online: false, group: null, canSend: true, reads: [], muted: false, mutedUntil: null, lastRead: 99, pins: [], canPin: false });
const attempts = ["1:02.34", "9.12", "DNF", "8.50", "9.90"].map((text, i) => ({ text, mark: i === 1 ? "best" : i === 2 ? "worst" : null }));
const liveRows = Array.from({ length: 21 }, (_, i) => ({ position: i + 1, name: i === 0 ? "Nguyễn Hoàng Phạm Trần Minh Anh" : `Người thi số ${i + 1}`, wcaId: `2020TEST${String(i + 1).padStart(2, "0")}`, countryIso2: "VN", attempts, average: "1:02.34", best: "9.12", singleRecord: i === 0 ? "NR" : null, averageRecord: null, advancing: i < 8, advancingQuestionable: false }));
const day = o => new Date(Date.now() + o * 864e5).toISOString().slice(0, 10);
const VOTES = ["cuber", "vncuber", "breakthrough", "female", "creator", "contributor", "moment", "cube3x3", "cubeBudget", "cube2x2", "cubePyraminx"];
const DATA = ["fastest333", "fastest222", "diligent", "improved", "roomWins", "topPost"];
const awards = () => ({ year: 2026, opensAt: Date.now() - 864e5, closesAt: Date.now() + 10 * 864e5, canVote: state.user ? "yes" : "signin",
  data: DATA.map((category, i) => ({ category, leaders: i < 3 ? [{ accountId: 901, displayName: "Người viết 1", avatarUrl: "", value: 8120 + i, postId: null }] : [] })),
  votes: VOTES.map((category, i) => ({ category, nominees: [1, 2].map(n => ({ id: i * 10 + n, name: `Đề cử ${n} hạng mục ${i + 1}`, note: "Ghi chú", url: "https://example.org/x" })), mine: state.mine && Math.floor(state.mine / 10) === i ? state.mine : null })) });
const NULLS = new Set();
function answer(name, input) {
  const error = (code, httpStatus, message = "Không tải được") => ({ error: { json: { message, code: -32603, data: { code, httpStatus } } } });
  const ok = json => ({ result: { data: { json } } });
  switch (name) {
    case "cfopAccount.me": return ok(state.user ? account : null);
    case "cfopAccount.login": return error("UNAUTHORIZED", 401, "Email hoặc mật khẩu không đúng.");
    case "cfopAccount.wca.oauthStatus": return ok({ configured: false });
    case "cfopAccount.cloudState.save": return ok({ revision: 1, updatedAt: "2026-12-27T00:00:00.000Z" });
    case "cfopAccount.background.get": return ok({ updatedAt: null, image: null });
    case "feed.explore": case "feed.list": case "feed.friends": case "feed.home": return ok({ posts: Array.from({ length: 6 }, (_, at) => post(at + 1)), nextCursor: null });
    case "feed.saved": return ok({ posts: state.saved.map(id => post(id, { saved: true })), nextCursor: null });
    case "feed.post": return ok(post(1, { achievement: { kind: "share" }, shared: post(2) }));
    case "feed.comments": return ok({ comments: [comment], nextCursor: null });
    case "feed.tag": case "feed.account": case "feed.group": return ok({ posts: [], nextCursor: null });
    case "feed.top": return ok({ posts: [] });
    case "feed.trendingTags": return ok({ tags: [] });
    case "social.privacy": return ok({ province: "", isPrivate: true, messagePolicy: "everyone", activityVisibility: "everyone", autoPostAchievements: true });
    case "social.profile": return error("NOT_FOUND", 404);
    case "groups.get": return ok({ id: 5, name: LONG_NAME, description: "Giới thiệu nhóm.", joinPolicy: "open", memberCount: 12, myRole: "member", canRead: true, invited: false });
    case "chat.thread": return ok(conversation(input.conversationId));
    case "chat.messages": return ok({ messages: [message(50, "Chào bạn, mai tập không?")], nextCursor: null });
    case "chat.send": return ok({ id: 60 });
    case "push.config": return ok({ enabled: false, publicKey: null, native: { android: false, ios: false } });
    case "feedback.bugReportStatus": return ok({ email: true });
    case "notifications.unreadCount": case "chat.unreadCount": return ok(0);
    case "notifications.list": case "chat.conversations": case "alerts.feed": case "groups.mine": case "groups.events": case "awards.forAccount": case "podium.badges": case "awards.hall": return ok([]);
    case "awards.current": return ok(awards());
    case "awards.vote": state.mine = input.nomineeId; return ok({ ok: true });
    case "awards.unvote": state.mine = null; return ok({ ok: true });
    case "wca.liveCompetition": return ok({ id: "HCM2026", name: "Giải mở rộng Thành phố Hồ Chí Minh cuối năm 2026", timezone: "Asia/Ho_Chi_Minh", rounds: [{ id: "r1", eventId: "333", eventName: "3x3x3", number: 1, status: "live", startsAt: "2026-12-23T02:00:00Z" }] });
    case "wca.liveRound": return ok({ roundId: "r1", attemptCount: 5, sortBy: "average", rows: liveRows, updatedAt: "2026-12-23T02:10:00Z" });
    case "wca.countries": return ok([{ iso2: "VN", name: "Vietnam", continentId: "_Asia" }]);
    case "wca.competitions": return ok([{ id: "Live2026", name: "Live Open 2026", status: "approved", startDate: day(-1), endDate: day(1), cityName: "Hà Nội", countryIso2: "VN", countryName: "Vietnam", venueName: "Nhà thi đấu", eventIds: ["333", "222"], latitude: 21, longitude: 105.8 }]);
    case "wca.competitionInfo": return state.competition === "error" ? error("SERVICE_UNAVAILABLE", 503) : ok({ id: input.id });
    case "wca.exportMeta": return ok({ exportDate: "2026-12-25T00:00:00Z" });
    default: NULLS.add(name); return ok(null);
  }
}
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/manifest+json", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon", ".woff2": "font/woff2", ".wasm": "application/wasm" };
createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  const origin = req.headers.origin;
  if (origin) { res.setHeader("access-control-allow-origin", origin); res.setHeader("access-control-allow-headers", "*, authorization, content-type, content-encoding, x-cfop-client"); res.setHeader("access-control-allow-methods", "*"); res.setHeader("access-control-expose-headers", "x-cfop-session-token"); res.setHeader("access-control-allow-private-network", "true"); }
  if (req.method === "OPTIONS") return res.writeHead(204).end();
  if (url.pathname === "/api/__qa/set") {
    for (const [k, v] of url.searchParams) state[k] = v === "1" || v === "true" ? true : v === "0" || v === "false" ? false : v === "null" ? null : v;
    return res.end(JSON.stringify(state));
  }
  if (url.pathname === "/api/__qa/log") return res.end(JSON.stringify({ log, nulls: [...NULLS] }));
  if (url.pathname === "/api/__qa/boot") {
    const ls = url.searchParams.get("ls") ?? "{}", to = url.searchParams.get("to") ?? "/";
    res.setHeader("content-type", "text/html");
    return res.end(`<script>localStorage.clear();const e=${ls.replace(/</g, "\\u003c")};for(const k in e)localStorage.setItem(k,typeof e[k]==="string"?e[k]:JSON.stringify(e[k]));location.replace(${JSON.stringify(to)})</script>`);
  }
  if (url.pathname.startsWith("/api/trpc/")) {
    const chunks = []; for await (const c of req) chunks.push(c);
    let body = Buffer.concat(chunks); if (/gzip/.test(req.headers["content-encoding"] ?? "")) body = gunzipSync(body);
    const names = decodeURIComponent(url.pathname.slice(10)).split(",");
    let inputs = {}; try { inputs = JSON.parse((req.method === "POST" ? body.toString() : url.searchParams.get("input")) || "{}"); } catch {}
    if (state.offline) return res.writeHead(503).end("x");
    log.push(...names.map(n => `${req.method} ${n}`));
    res.setHeader("content-type", "application/json");
    return res.end(JSON.stringify(names.map((n, i) => answer(n, (inputs[String(i)] ?? inputs)?.json ?? {}))));
  }
  if (url.pathname.startsWith("/api/")) return res.writeHead(204).end();
  let file = path.join(ROOT, path.normalize(decodeURIComponent(url.pathname)));
  if (!file.startsWith(ROOT) || !existsSync(file) || statSync(file).isDirectory()) { if (path.extname(url.pathname)) return res.writeHead(404).end(); file = path.join(ROOT, "index.html"); }
  res.setHeader("content-type", TYPES[path.extname(file)] ?? "application/octet-stream");
  if (file.includes(`${path.sep}assets${path.sep}`)) res.setHeader("cache-control", "public, max-age=31536000, immutable");
  res.end(readFileSync(file));
}).listen(PORT, () => console.log(`mock http://localhost:${PORT} ${ROOT}`));
