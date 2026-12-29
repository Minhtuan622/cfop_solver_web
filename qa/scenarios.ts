import type { Page } from "@playwright/test";
import { TIMER_EVENT_IDS } from "../shared/timerEvents";
import { ALGORITHM_LIBRARY_SETS } from "../client/src/features/last-layer/lib/algorithmLibrarySets";
import { ALL_LESSONS } from "../client/src/features/learn/lib/curriculum";
import { translate } from "../client/src/lib/i18n";
import { LONG, LONG_GROUP, SCRAMBLE, type Data, type Persona } from "./mocks";

export type Scenario = {
  id: string;
  area: string;
  path: string;
  persona?: Persona;
  data?: Data;
  vary?: string;
  store?: Record<string, unknown>;
  session?: Record<string, string>;
  /** Chờ thấy phần tử này rồi mới đo. */
  ready?: string;
  /** Thao tác thật (bấm, gõ) sau khi trang mở. */
  act?: (page: Page) => Promise<void>;
  /** Ngoài 218 kịch bản của tài liệu. */
  extra?: boolean;
};

const vi = (key: string) => translate("vi", key as never);
/** Chọn mục trong bảng Tùy chọn của trang như người dùng: mở lần lượt từng nút tới khi thấy mục cần. */
async function pickView(page: Page, name: string) {
  const openers = page.getByRole("main").locator("[data-page-options]");
  const radio = page.getByRole("radio", { name, exact: true });
  await openers.first().waitFor();
  for (let i = 0; i < (await openers.count()); i += 1) {
    await openers.nth(i).click();
    await page.getByRole("dialog").waitFor();
    if (await radio.count()) { await radio.first().click(); return; }
    await page.keyboard.press("Escape");
    await page.getByRole("dialog").waitFor({ state: "detached" });
  }
  throw new Error(`Không thấy mục ${name}`);
}

const HOUR = 3_600_000;
export const history = (count: number) => {
  const now = Date.now();
  const events = ["333", "333", "333", "222", "444", "333oh", "minx", "333mbf"];
  return Array.from({ length: count }, (_, i) => {
    const ms = i % 9 === 4 ? 662_340 : 9_842 + ((i * 7919) % 70_000);
    return {
      id: `qa-${i}`, createdAt: now - i * 5 * HOUR - HOUR, elapsedMs: ms, inspectionMs: 9_000, input: SCRAMBLE, inputKind: "scramble", moves: 46 + (i % 9),
      penalty: i % 11 === 3 ? "+2" : i % 13 === 5 ? "DNF" : "none", solution: "x2 D' L F2 D' L' B D2 U' R B2 U L D2 B2 D F", note: i % 6 === 2 ? "Ghi chú dài của lượt này để thử xuống dòng trong bảng và thẻ kết quả" : "",
      tags: i % 5 === 1 ? ["buổi sáng", "khônggiandàikhôngkhoảngtrắngđểthửtràn"] : [], phaseSplits: ms < 60_000 ? [{ phase: "Cross", markedAtMs: ms * 0.18, elapsedMs: ms * 0.18 }, { phase: "F2L", markedAtMs: ms * 0.64, elapsedMs: ms * 0.46 }, { phase: "OLL", markedAtMs: ms * 0.82, elapsedMs: ms * 0.18 }, { phase: "PLL", markedAtMs: ms, elapsedMs: ms * 0.18 }] : [],
      eventId: events[i % events.length] === "333mbf" ? "333" : events[i % events.length],
    };
  });
};
const H = "cfop-solve-history-v1";
const cubes = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `c${i}`, name: i % 2 ? "GAN 16 Maglev Max bản kỷ niệm 10 năm" : `MoYu ${i}`, puzzle: (["333", "222", "444", "minx"] as const)[i % 4], createdAt: Date.now() - 9e9, updatedAt: Date.now(), logs: [{ id: "l1", kind: "lube", day: "2026-11-02", note: "Bôi trơn lõi, chỉnh lực bốn góc cho đều tay" }] }));
const S = encodeURIComponent;
const SOLVE = "/learn/solve?k=cfop&s=R+U+R%27+U%27+L2+D+F2+U+R2+B%27+L+F%27";
const REPLAY = `/replay?event=333&scramble=${S(SCRAMBLE)}&solution=${S("x2 D' L F2 D' L' B D2 U' R B2 U L D2 B2 D F")}&ms=72340`;

const out: Scenario[] = [];
const add = (area: string, id: string, path: string, more: Partial<Scenario> = {}) => out.push({ area, id: `${area}:${id}`, path, ...more });

// Bắt đầu (2)
add("home", "first", "/", { persona: "guest" });
add("home", "played", "/", { persona: "member", store: { [H]: history(48), "cfop-experience-v1": "fast", "cfop-learn-progress-v1": { done: [], quizBest: 7 } } });
// Học và giải (61)
for (const id of TIMER_EVENT_IDS) add("learn", `path-${id}`, "/learn", { store: { "cfop-learn-track-v1": id } });
add("learn", "solve", "/learn/solve");
add("learn", "solve-cfop", SOLVE, { ready: '[data-testid="follow-moves"]' });
add("learn", "solve-bld", `/learn/solve?k=bld&s=${S(SCRAMBLE)}`);
add("learn", "solve-fm", `/learn/solve?k=fm&s=${S(SCRAMBLE)}`);
add("learn", "keyhole-fr", "/learn/keyhole?example=fr");
add("learn", "keyhole-pseudo", "/learn/keyhole?example=pseudo");
add("learn", "review-home", "/learn/review");
add("learn", "bld-memo", "/learn/review?lane=bld&memo");
for (const lane of ["lastlayer", "bld", "cfop", "2x2", "pyraminx", "skewb", "roux", "sq1", "4x4", "5x5", "fto", "fto2"]) add("learn", `review-${lane}`, `/learn/review?lane=${lane}`);
for (const set of ALGORITHM_LIBRARY_SETS) add("learn", `catalog-${set.id}`, `/learn/catalog?set=${set.id}`);
// Luyện tập (25)
for (const id of TIMER_EVENT_IDS) add("practice", `timer-${id}`, "/timer", { store: { "cfop-timer-event": id, [H]: history(48) } });
add("practice", "timer-relay", "/timer", { store: { "cfop-timer-relay": "relay-2-7" } });
add("practice", "timer-trend", "/timer?view=case-trend", { store: { [H]: history(48) } });
for (const id of ["333", "222", "444"]) add("practice", `play-${id}`, "/play", { store: { "cfop-play-puzzle-v1": id } });
add("practice", "coach-empty", "/coach");
add("practice", "coach-data", "/coach", { store: { [H]: history(200) } });
// Dữ liệu (13)
add("data", "history-empty", "/history");
for (const n of [1, 5, 48, 200]) add("data", `history-${n}`, "/history", { store: { [H]: history(n) } });
add("data", "history-backup-empty", "/history?backup");
add("data", "history-backup", "/history?backup", { store: { [H]: history(48) } });
add("data", "history-ao5", "/history?view=ao5", { store: { [H]: history(48) } });
add("data", "history-ao5-empty", "/history?view=ao5");
add("data", "recap-empty", "/recap");
add("data", "recap", "/recap", { store: { [H]: history(200) } });
add("data", "cubes-empty", "/cubes");
add("data", "cubes", "/cubes", { store: { "cfop-cubes-v1": cubes(6), [H]: history(48) } });
// Công cụ (6)
add("tools", "video", "/video");
add("tools", "video-data", "/video", { store: { [H]: history(48) } });
add("tools", "replay", REPLAY);
add("tools", "replay-long", `${REPLAY.replace("72340", "662340")}&pen=%2B2`);
add("tools", "replay-bad", "/replay?event=333&scramble=%3Cx%3E");
add("tools", "mosaic", "/mosaic");
// Thi đấu (10)
add("compete", "daily-guest", "/daily", { persona: "guest" });
add("compete", "daily-new", "/daily", { persona: "member" });
add("compete", "daily-done", "/daily", { persona: "member", vary: "done" });
add("compete", "rooms-guest", "/rooms", { persona: "guest" });
add("compete", "rooms", "/rooms", { persona: "member" });
add("compete", "room-guest", "/rooms/ABCD", { persona: "guest" });
add("compete", "room-waiting", "/rooms/ABCD", { persona: "member", vary: "waiting" });
add("compete", "room-active", "/rooms/ABCD", { persona: "member", vary: "active" });
add("compete", "room-submitted", "/rooms/ABCD", { persona: "member", vary: "submitted" });
add("compete", "room-finished", "/rooms/ABCD", { persona: "member", vary: "finished" });
// Xếp hạng (3)
add("rank", "competition", "/competition", { persona: "member" });
add("rank", "leaderboard", "/leaderboard", { persona: "guest" });
add("rank", "player", "/competition/player/900", { persona: "member" });
// Bình chọn (7)
for (const tab of ["web", "wca", "vote", "hall"]) add("awards", tab, `/awards?tab=${tab}`, { persona: "member" });
for (const tab of ["guess", "results", "board"]) add("awards", `podium-${tab}`, `/podium?tab=${tab}`, { persona: "member" });
// WCA (8)
add("wca", "calendar", "/wca", { persona: "guest" });
add("wca", "calendar-mine", "/wca", { persona: "member" });
for (const view of ["top", "records", "recent", "history", "stats"]) add("wca", view, `/wca?tab=rankings&view=${view}`, { persona: "guest" });
add("wca", "community", "/wca?tab=community", { persona: "guest" });
// Giải WCA (3)
add("wcacomp", "info", "/wca/competitions/Comp1", { persona: "member" });
add("wcacomp", "live", "/wca/live/HCM2026", { persona: "guest" });
add("wcacomp", "live-tv", "/wca/live/HCM2026?tv=1", { persona: "guest" });
// Vận động viên (7)
add("person", "profile", "/wca/persons/2016ABCD01");
add("person", "details", "/wca/persons/2016ABCD01/details");
add("person", "not-found", "/wca/persons/2099NONE99", { vary: "not-found" });
add("person", "compare-none", "/wca/compare");
add("person", "compare-one", "/wca/compare?a=2016ABCD01");
add("person", "compare-two", "/wca/compare?a=2016ABCD01&b=2018EFGH02");
add("person", "compare-same", "/wca/compare?a=2016ABCD01&b=2016ABCD01");
// Cộng đồng (13)
add("community", "guest", "/community", { persona: "guest" });
for (const s of ["friends", "groups", "messages", "saved"]) add("community", `guest-${s}`, `/community/${s}`, { persona: "guest" });
add("community", "feed", "/community", { persona: "member" });
for (const s of ["explore", "friends", "groups", "messages", "saved"]) add("community", s, `/community/${s}`, { persona: "member" });
add("community", "layout", "/community?layout=1", { persona: "member" });
add("community", "empty", "/community", { persona: "member", data: "empty" });
// Chi tiết xã hội (10)
add("social", "profile", "/community/u/900", { persona: "member" });
add("social", "profile-friend", "/community/u/900", { persona: "member", vary: "friend" });
add("social", "profile-private", "/community/u/900", { persona: "member", vary: "private" });
add("social", "profile-guest", "/community/u/900", { persona: "guest" });
add("social", "post", "/community/p/1", { persona: "member" });
add("social", "post-share", "/community/p/2", { persona: "member", vary: "share" });
add("social", "post-gone", "/community/p/99", { persona: "member", vary: "not-found" });
add("social", "tag", "/community/tag/rubik", { persona: "member" });
add("social", "chat", "/community/chat/10", { persona: "member" });
add("social", "chat-group", "/community/chat/30", { persona: "member" });
// Nhóm và giải CLB (8)
for (const tab of ["posts", "comps", "chat", "ranking", "members"]) add("group", tab, `/community/g/5?tab=${tab}`, { persona: "member", vary: "owner" });
add("group", "invite-only", "/community/g/5", { persona: "member", vary: "invite-none" });
add("group", "comp-manage", "/community/g/5/comps/1", { persona: "member", vary: "manage" });
add("group", "comp-view", "/community/g/5/comps/1?view=results&event=333", { persona: "guest" });
// Cá nhân (14)
add("me", "profile-guest", "/profile", { persona: "guest" });
add("me", "profile", "/profile", { persona: "member", store: { [H]: history(48) } });
add("me", "profile-no-wca", "/profile", { persona: "member", vary: "no-wca" });
add("me", "password", "/profile?action=password", { persona: "member" });
add("me", "reset", "/profile?reset=qa-token-gia", { persona: "guest" });
add("me", "competitions", "/profile?view=competitions", { persona: "member" });
add("me", "settings-guest", "/settings", { persona: "guest" });
add("me", "settings-privacy-guest", "/settings?group=privacy", { persona: "guest" });
for (const g of ["solver", "timer", "study", "appearance", "privacy", "account"]) add("me", `settings-${g}`, `/settings?group=${g}`, { persona: "member" });
// Quản trị (6)
add("admin", "guest", "/admin", { persona: "guest" });
add("admin", "member", "/admin", { persona: "member" });
for (const tab of ["open", "resolved", "locked", "backup"]) add("admin", tab, `/admin?tab=${tab}`, { persona: "admin" });
// Trợ giúp (9)
add("help", "guide", "/guide");
for (const g of ["learn", "practice", "compete", "wca", "faq"]) add("help", g, `/guide/${g}`);
add("help", "about", "/about");
add("help", "donate", "/donate");
add("help", "guide-bad", "/guide/khong-co");
// Phản hồi (2)
add("feedback", "report", "/report-bug");
add("feedback", "contact", "/contact");
// Nội dung dài (4)
for (const p of ["privacy", "terms", "licenses", "data-deletion"]) add("legal", p, `/${p}`);
// Link cũ (5)
for (const p of ["study?lane=cfop", "support", "about-us", "challenge", "records"]) add("old", p.split("?")[0]!, `/${p}`);
// Lỗi (2)
add("error", "404", "/404");
add("error", "unknown", "/duong/dan/khong/co");

export const MAP_COUNT = out.length;

// Bổ sung ngoài 218: lỗi, rỗng, nhiều dữ liệu, vai trò khác, hộp đang mở và bước con.
const more = (id: string, path: string, rest: Partial<Scenario> = {}) => add("extra", id, path, { extra: true, persona: "member", ...rest });
for (const [id, path] of [["feed", "/community"], ["explore", "/community/explore"], ["friends", "/community/friends"], ["groups", "/community/groups"], ["messages", "/community/messages"], ["group", "/community/g/5"], ["post", "/community/p/1"], ["user", "/community/u/900"], ["chat", "/community/chat/10"], ["daily", "/daily"], ["rooms", "/rooms"], ["room", "/rooms/ABCD"], ["leaderboard", "/leaderboard"], ["awards", "/awards?tab=web"], ["vote", "/awards?tab=vote"], ["podium", "/podium"], ["wca", "/wca"], ["rankings", "/wca?tab=rankings"], ["wca-comp", "/wca/competitions/Comp1"], ["wca-live", "/wca/live/HCM2026"], ["person", "/wca/persons/2016ABCD01"], ["compare", "/wca/compare?a=2016ABCD01&b=2018EFGH02"], ["profile", "/profile"], ["settings-privacy", "/settings?group=privacy"]] as const) more(`error-${id}`, path, { data: "error" });
for (const [id, path] of [["explore", "/community/explore"], ["friends", "/community/friends"], ["groups", "/community/groups"], ["messages", "/community/messages"], ["saved", "/community/saved"], ["group", "/community/g/5"], ["comp", "/community/g/5/comps/1"], ["daily", "/daily"], ["rooms", "/rooms"], ["leaderboard", "/leaderboard"], ["awards", "/awards?tab=web"], ["vote", "/awards?tab=vote"], ["podium", "/podium"], ["wca", "/wca"], ["rankings", "/wca?tab=rankings"], ["live", "/wca/live/HCM2026"], ["comp-wca", "/wca/competitions/Comp1"]] as const) more(`empty-${id}`, path, { data: "empty" });
more("admin-empty", "/admin", { persona: "admin", data: "empty" });
more("admin-error", "/admin", { persona: "admin", data: "error" });
more("many-explore", "/community/explore", { data: "many" });
more("many-members", "/community/g/5?tab=members", { data: "many" });
more("history-2000", "/history", { store: { [H]: history(2000) } });
more("many-leaderboard", "/leaderboard", { data: "many" });
for (const v of ["before", "closed", "tooNew"]) more(`vote-${v}`, "/awards?tab=vote", { vary: v });
more("room-spectator", "/rooms/ABCD", { vary: "active:spectator" });
more("room-777", "/rooms/ABCD", { vary: "777" });
more("room-minx", "/rooms/ABCD", { vary: "minx" });
more("room-guest-full", "/rooms/ABCD", { persona: "guest", vary: "full" });
more("chat-blocked", "/community/chat/10", { vary: "blocked" });
more("post-poll", "/community/p/5", { vary: "poll" });
more("group-gone", "/community/g/99", { vary: "not-found" });
more("room-gone", "/rooms/ZZZZ", { vary: "not-found" });
for (const tab of ["results", "psych", "forecast", "schedule", "rounds", "scrambles"]) more(`wcacomp-${tab}`, "/wca/competitions/Comp1", { vary: tab === "results" || tab === "scrambles" ? "past" : "future", act: page => pickView(page, vi(`wcax.section.${tab}`)) });
more("wcacomp-running", "/wca/competitions/Comp1", { vary: "running" });
more("report-context", "/report-bug?source=solver", { vary: "mail-off" });
more("nav-pinned", "/", { store: { "cfop-nav-custom": { hidden: [], pinned: ["/learn/catalog", "/rooms", "/video"], tabs: null } } });
const samples = new Map<string, string>();
for (const lesson of ALL_LESSONS) { const kind = /[?&]k=([^&]+)/.exec(lesson.action?.href ?? "")?.[1]; if (kind && !samples.has(kind)) samples.set(kind, lesson.action!.href); }
for (const [kind, href] of samples) if (!["cfop", "bld", "fm"].includes(kind)) more(`solve-${kind}`, href);
more("solve-paint", "/learn/solve", { act: async page => { await page.getByRole("button", { name: /^CFOP/ }).first().click(); await pickView(page, vi("solverWizard.tab.state")); } });
more("solve-other", "/learn/solve", { act: page => page.getByText("Khối khác hoặc phương pháp khác?").click() });
for (const [id, path] of [["timer", "/timer"], ["history", "/history"], ["play", "/play"], ["daily", "/daily"], ["wca", "/wca"], ["learn", "/learn"]] as const) more(`options-${id}`, path, { store: { [H]: history(48) }, act: page => page.getByRole("main").locator("[data-page-options]").first().click() });

export const SCENARIOS = out;
void LONG; void LONG_GROUP;
