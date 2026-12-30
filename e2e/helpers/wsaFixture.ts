import type { BrowserContext, Page } from "@playwright/test";
import { mockTrpc, type Reply } from "./mockTrpc";

/** Dữ liệu giả đủ dày cho các trang WCA, Cộng đồng, Tài khoản: tên rất dài, chuỗi không khoảng trắng, số lớn. */
const LONG = "Nguyễn Hoàng Phạm Trần Minh Anh Bảo Châu Tôn Nữ";
const UNBROKEN = "Wolfeschlegelsteinhausenbergerdorff";
const CLUB = "Câu lạc bộ Rubik thành phố Hồ Chí Minh và các tỉnh lân cận mùa giải cuối năm";
const day = (offset = 0) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

export const wsaAccount = {
  id: 802, email: "mot-dia-chi-rat-dai-de-thu-ngat-dong@example.test", displayName: LONG, bio: "Giới thiệu ngắn", avatarUrl: "", goalMs: null, wcaId: null, isAdmin: true,
  createdAt: "2026-08-27T00:00:00.000Z", lastSignedIn: "2026-08-27T00:00:00.000Z",
};
const author = (id: number, displayName = `Người viết ${id}`) => ({ id, displayName, avatarUrl: "" });
export const wsaPost = (id: number, extra: Record<string, unknown> = {}) => ({
  id, author: author(900 + id, id === 1 ? UNBROKEN : LONG), achievement: { kind: "text" }, text: `Bài số ${id} #3x3oh https://example.org/${"duong-dan-rat-dai-".repeat(5)} hết.`, images: [],
  createdAt: "2026-12-20T00:00:00.000Z", editedAt: null, likeCount: 1234, reactions: { like: 1200, haha: 30, wow: 4 }, myReaction: null, commentCount: 1000,
  likedByMe: false, poll: null, mine: false, canEdit: false, canDelete: false, saved: false, canShare: true, shared: null, group: null, mentions: [], ...extra,
});
const posts = [
  wsaPost(1),
  wsaPost(2, { poll: { options: [{ id: 1, label: "Lựa chọn rất dài để thử ngắt dòng trong thẻ hẹp", votes: 3 }, { id: 2, label: UNBROKEN, votes: 1 }], totalVotes: 4, myOptionId: 1 } }),
  wsaPost(3, { achievement: { kind: "share", postId: 1 }, shared: wsaPost(1) }),
];
const message = (id: number, content: string, mine = false) => ({
  id, author: author(mine ? 802 : 950, mine ? LONG : "Lan"), content, hidden: false, recalled: false, image: null, createdAt: "2026-12-21T00:00:00.000Z", mine,
  reactions: { like: 2, haha: 0, wow: 0 }, myReaction: null, replyTo: null, mentions: [], mentionsMe: false, pinned: false, forwarded: false, edited: false, canEdit: mine,
});
const group = { id: 5, name: CLUB, description: "Giới thiệu của nhóm. ".repeat(6), joinPolicy: "open", memberCount: 12, myRole: "owner", canRead: true, invited: false };
const result = (n: number) => ({
  pos: n, name: n === 1 ? LONG : n === 2 ? UNBROKEN : `Người thi ${n}`, wcaId: `2016ABCD0${n}`, countryIso2: "VN", best: 6200 + n, average: 6500 + n,
  attempts: [6200, -1, -2, 6500, 7000], singleRecord: n === 1 ? "NR" : null, averageRecord: null,
});
const ranks = { world: 123456, continental: 23456, country: 1234 };
export const wsaPerson = (wcaId: string, name = LONG) => ({
  wcaId, name, countryIso2: "VN", countryName: "Vietnam", avatarUrl: null, competitionCount: 118, medals: { gold: 12, silver: 3, bronze: 4, total: 19 }, records: { total: 2 },
  profileUrl: "https://example.org/p", totalSolves: 12345,
  personalRecords: ["333", "333oh", "minx", "333mbf"].map(eventId => ({ eventId, singleCentiseconds: eventId === "333mbf" ? 890360001 : 62345, averageCentiseconds: eventId === "333mbf" ? null : 63456, singleRanks: ranks, averageRanks: ranks })),
});
const nulls = [
  "shortName", "venueDetails", "announcedAt", "cancelledAt", "resultsPostedAt", "guestsEntryFee", "eventsPerRegistrationLimit", "onTheSpotRegistration", "onTheSpotEntryFee",
  "qualificationResults", "spotsLeft", "waitingListCount", "registrationFull", "numberOfBookmarks", "scoretakingSoftware", "information", "extraRegistrationRequirements", "externalRegistrationPage", "website",
  "guestsEnabled", "guestsPerRegistrationLimit", "refundPolicyLimitDate", "eventChangeDeadlineDate", "waitingListDeadlineDate", "entryFee",
];
const COMP = "Giải mở rộng Thành phố Hồ Chí Minh cuối năm 2026";
export const wsaCompetition = {
  ...Object.fromEntries(nulls.map(key => [key, null])),
  id: "HCM2026", name: COMP, city: "Hồ Chí Minh", countryIso2: "VN", venue: "Nhà thi đấu đa năng quận Bình Thạnh", venueAddress: "Số 1 đường rất dài, phường Rất Dài", latitude: 10, longitude: 106,
  startDate: day(-1), endDate: day(1), registrationOpen: "2026-11-01T00:00:00Z", registrationClose: "2026-12-01T00:00:00Z", competitorLimit: 120, refundPolicyPercent: 50,
  eventIds: ["333", "222", "333oh", "minx"], mainEventId: "333", seriesIds: [], delegates: [{ name: LONG, wcaId: "2010AAAA01", email: null, url: null, avatarUrl: null }], organizers: [{ name: UNBROKEN, wcaId: null, email: null, url: null, avatarUrl: null }],
  wcaUrl: "https://example.org/c", liveUrl: "https://example.org/live",
};
const activity = (id: number, code: string, name: string) => ({ id, parentId: null, code, name, startTime: "2026-12-23T02:30:00Z", endTime: "2026-12-23T03:30:00Z", timezone: "Asia/Ho_Chi_Minh", roomName: "Phòng thi chính tầng hai", venueName: "Nhà thi đấu" });

const replies: Reply = (name, input) => {
  switch (name) {
    case "cfopAccount.wca.oauthStatus": case "cfopAccount.wca.loginStatus": return { configured: true };
    case "cfopAccount.googleConfigured": case "cfopAccount.facebookConfigured": return true;
    case "cfopAccount.cloudState.get": return { payload: null, revision: null, updatedAt: null };
    case "cfopAccount.sessions.list": return { sessions: [] };
    case "social.privacy": return { province: "", isPrivate: false, messagePolicy: "everyone", activityVisibility: "everyone", autoPostAchievements: true };
    case "social.overview": {
      const one = (id: number, displayName: string) => ({ id, displayName, avatarUrl: "", wcaId: "2016ABCD01", relation: {} });
      return { friends: [one(1, LONG), one(2, UNBROKEN)], incomingFriendRequests: [one(3, LONG)], outgoingFriendRequests: [one(4, "Tuấn")], followRequests: [one(5, LONG)], following: [], followers: [] };
    }
    case "social.profile":
      return { id: input.accountId, displayName: LONG, avatarUrl: "", bio: "Giới thiệu", wcaId: "2016ABCD01", province: "", isPrivate: false, limited: false, self: false, canMessage: true, createdAt: "2026-08-27T00:00:00.000Z",
        relation: { following: false, followsYou: true, friend: false }, counts: { followers: 12345, following: 1234, friends: 123 }, mutual: null };
    case "feed.home": case "feed.explore": case "feed.saved": case "feed.tag": case "feed.account": case "feed.group": return { posts, nextCursor: null };
    case "feed.post": return posts[1];
    case "feed.comments": return { comments: [{ id: 1, parentId: null, author: author(950, UNBROKEN), content: "Hay quá ".repeat(8), mentions: [], createdAt: "2026-12-21T00:00:00.000Z", editedAt: null, likeCount: 3, likedByMe: false, mine: false, canEdit: false, canDelete: false }], nextCursor: null };
    case "feed.trendingTags": return { tags: [{ tag: "3x3oh", count: 12 }] };
    case "groups.get": return group;
    case "groups.mine": return [{ ...group, role: "owner" }];
    case "groups.search": return { groups: [{ ...group, id: 6 }] };
    case "groups.members": return [{ role: "owner", person: author(802, LONG) }, { role: "member", person: author(2, UNBROKEN) }];
    case "groups.ohWeek": return { weekStart: "2026-12-28", endsAt: "2027-01-04T00:00:00.000Z", member: true, mine: null, scrambles: ["R U R' U' F2 D L2 B U2 R2 F D2 L B2", "R U R' U'", "R U", "R", "U"], total: 1, rows: [{ rank: 1, isMe: false, person: author(2, UNBROKEN), averageMs: 23450, bestMs: 21000, attempts: [{ ms: 21000, penalty: "none" }] }] };
    case "groups.leaderboard": case "friends.leaderboard": return { friendCount: 2, rows: [{ rank: 1, isMe: false, valueMs: 63450, person: author(2, UNBROKEN) }, { rank: 2, isMe: true, valueMs: 73450, person: author(802, LONG) }] };
    case "groupComps.get":
      return { id: 7, groupId: 5, groupName: CLUB, groupJoinPolicy: "open", heldOn: "2026-12-20", canManage: true, name: "Giải giao lưu cuối năm của câu lạc bộ", events: [{ eventId: "333", format: "ao5" }],
        competitors: [{ id: 1, name: LONG }, { id: 2, name: UNBROKEN }],
        results: [{ competitorId: 1, eventId: "333", attempts: [{ ms: 62340, penalty: "+2" }, { ms: 0, penalty: "DNF" }, { ms: 0, penalty: "DNS" }, { ms: 72340, penalty: "none" }, { ms: 72340, penalty: "none" }] }] };
    case "chat.conversations": return [{ id: 10, kind: "direct", person: author(910, LONG), groupName: null, online: true, unread: 120, muted: false, lastMessage: { content: "Tin cuối", hidden: false, recalled: false, mine: false, hasImage: false, createdAt: "2026-12-21T00:00:00.000Z" } }];
    case "chat.thread": case "chat.group":
      return { id: 10, kind: name === "chat.group" ? "group" : "direct", person: name === "chat.group" ? null : { ...author(910, LONG), wcaId: null, isPrivate: false, canSend: true }, online: true, group: name === "chat.group" ? { id: 5, name: CLUB, memberCount: 12 } : null,
        canSend: true, reads: [], muted: false, mutedUntil: null, lastRead: 9999, pins: [], canPin: false };
    case "chat.messages": return { messages: [message(2, `${UNBROKEN}${UNBROKEN}`, true), message(1, "Chào bạn, hẹn chiều nay ở câu lạc bộ nhé")], nextCursor: null };
    case "wca.competitions":
      return [["Mo2026", {}], ["Huy2026", { status: "cancelled", startDate: day(3), endDate: day(4) }]].map(([id, extra]) => ({ id, name: `${COMP} ${id}`, status: "approved", startDate: day(-1), endDate: day(1), cityName: "Hồ Chí Minh", countryIso2: "VN", countryName: "Vietnam", venueName: "[Nhà thi đấu](https://example.org/venue)", eventIds: ["333", "222", "333oh"], latitude: 21, longitude: 105.8, ...(extra as object) }));
    case "wca.countries": return [{ iso2: "VN", name: "Vietnam", continentId: "_Asia" }];
    case "wca.exportRanking": return { entries: Array.from({ length: 12 }, (_, i) => ({ rank: i + 1, personId: `2016ABCD${String(i + 1).padStart(2, "0")}`, name: i ? LONG : UNBROKEN, countryIso2: "VN", best: 6200 + i })) };
    case "wca.exportMeta": return { exportDate: "2026-12-25T00:00:00Z" };
    case "wca.person": return wsaPerson(input.wcaId);
    case "wca.compare":
      return { a: wsaPerson(input.a), b: wsaPerson(input.b, UNBROKEN), headToHead: { rounds: 0, aWins: 0, bWins: 0, ties: 0, competitions: 0, byEvent: [], recent: [] },
        events: [{ eventId: "333", single: { a: 62345, b: 71000 }, average: { a: 63345, b: -1 } }, { eventId: "minx", single: { a: null, b: 91000 }, average: { a: null, b: null } }] };
    case "wca.community": return { delegates: [{ name: LONG, wcaId: "2010AAAA01", countryIso2: "VN", location: "Vietnam", status: "delegate", email: null, avatarUrl: null, url: null }], teams: [] };
    case "wca.competitionInfo": return wsaCompetition;
    case "wca.competitionResults": return { events: [{ eventId: "333", rounds: [{ roundTypeId: "f", roundName: "Chung kết", formatId: "a", rows: [1, 2, 3, 4].map(result) }] }] };
    case "wca.psychSheet": return { sortBy: "average", rows: [1, 2, 3].map(n => ({ pos: n, name: n === 1 ? LONG : UNBROKEN, wcaId: `2016ABCD0${n}`, countryIso2: "VN", single: { best: 700 + n, rank: 1234 }, average: { best: 800 + n, rank: 2345 } })) };
    case "wca.competitionSchedule": return { competitorCount: 21, me: null, activities: [activity(1, "333-r1", "3x3x3 Cube, Round 1"), activity(2, "minx-r1", "Megaminx, Round 1")] };
    case "wca.liveCompetition": return { id: "HCM2026", name: COMP, timezone: "Asia/Ho_Chi_Minh", rounds: [1, 2].map(number => ({ id: `r${number}`, eventId: "333", eventName: "3x3x3", number, status: number === 1 ? "done" : "live", startsAt: "2026-12-23T02:00:00Z" })) };
    case "wca.liveRound":
      return { roundId: input.roundId, attemptCount: 5, sortBy: "average", updatedAt: "2026-12-23T02:10:00Z",
        rows: Array.from({ length: 21 }, (_, i) => ({ position: i + 1, name: i === 0 ? LONG : i === 1 ? UNBROKEN : `Người thi số ${i + 1}`, wcaId: `2020TEST${String(i + 1).padStart(2, "0")}`, countryIso2: "VN", attempts: ["1:02.34", "9.12", "DNF", "8.50", "9.90"].map(text => ({ text, mark: null })), average: "1:02.34", best: "9.12", singleRecord: null, averageRecord: null, advancing: i < 8, advancingQuestionable: false })) };
    case "admin.reports":
      return [1, 2].map(id => ({ id, status: input.status, resolution: "", targetType: "post", targetId: id, reason: "spam", details: "Chi tiết ".repeat(10), createdAt: "2026-12-20T00:00:00.000Z", autoHidden: false, reporter: author(4, LONG),
        target: { gone: false, author: { ...author(9, UNBROKEN), lockedAt: null }, text: `Nội dung ${UNBROKEN}`, imageUrl: null, hiddenAt: null, recalledAt: null, chatGroup: null } }));
    case "admin.openCount": return { count: 2 };
    case "admin.backupStatus": return { mailReady: false, recipients: [], hasKey: false, keyCreatedAt: null, lastSuccessAt: null, lastSizeBytes: null, lastError: null };
    case "feedback.bugReportStatus": return { email: true };
    default: return undefined;
  }
};

export async function wsaFixture(target: BrowserContext | Page, { signedIn = true, language = "vi", reply = (() => undefined) as Reply } = {}) {
  const calls = await mockTrpc(target, async (name, input) => {
    const own = await reply(name, input);
    if (own !== undefined) return own;
    if (name === "cfopAccount.me") return signedIn ? wsaAccount : null;
    return replies(name, input);
  });
  await target.addInitScript(value => { if (!localStorage.getItem("cfop-language")) localStorage.setItem("cfop-language", value); }, language);
  return calls;
}

/** Mọi trang của ba nhóm; `signedIn` là phải có tài khoản mới có nội dung. */
export const WSA_ROUTES: readonly { path: string; signedIn: boolean }[] = [
  ...["/wca", "/wca?tab=rankings", "/wca?tab=community", "/wca/live/HCM2026", "/wca/competitions/HCM2026", "/wca/persons/2016ABCD01", "/wca/persons/2016ABCD01/details", "/wca/compare?a=2016ABCD01&b=2018EFGH02",
    "/community/explore", "/community/friends", "/community/p/1", "/community/u/9", "/community/tag/wca_c__hcm2026", "/profile", "/profile?wca=loginUnverified", "/settings?group=appearance", "/settings?group=privacy",
    "/guide", "/guide/learn", "/guide/practice", "/guide/compete", "/guide/wca", "/guide/faq", "/about", "/privacy", "/terms", "/licenses", "/data-deletion?code=Ab3Ab3Ab3Ab3Ab3Ab3Ab3Ab3Ab3Ab3Ab3Ab3Ab3A", "/contact", "/report-bug", "/donate", "/khong-co-trang-nay",
  ].map(path => ({ path, signedIn: false })),
  ...["/community", "/community/friends", "/community/groups", "/community/messages", "/community/saved", "/community/chat/10", "/community/p/1", "/community/u/9", "/community/tag/3x3oh",
    "/community/g/5", "/community/g/5?tab=comps", "/community/g/5?tab=chat", "/community/g/5?tab=ranking", "/community/g/5?tab=members", "/community/g/5/comps/7?view=results&event=333",
    "/profile", "/settings?group=solver", "/settings?group=timer", "/settings?group=study", "/settings?group=appearance", "/settings?group=privacy", "/settings?group=account", "/admin", "/admin?tab=resolved", "/admin?tab=locked", "/admin?tab=backup",
  ].map(path => ({ path, signedIn: true })),
];
