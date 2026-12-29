import type { inferRouterOutputs } from "@trpc/server";
import superjson from "superjson";
import type { BrowserContext } from "@playwright/test";
import type { AppRouter } from "../server/routers";

/** Dữ liệu giả có kiểu theo đúng router máy chủ: sai hình dạng là tsc báo. Không có dữ liệu thật. */
type O = inferRouterOutputs<AppRouter>;
type At<T, P extends string> = P extends `${infer A}.${infer B}` ? (A extends keyof T ? At<T[A], B> : never) : P extends keyof T ? T[P] : never;
type Paths<T, D extends unknown[] = []> = D["length"] extends 3 ? never : { [K in keyof T & string]: T[K] extends (...args: never) => unknown ? never : K | `${K}.${Paths<T[K], [...D, 1]>}` }[keyof T & string];
export type Persona = "guest" | "member" | "admin" | "limited";
export type Data = "normal" | "empty" | "error" | "many";
export type Ctx = { persona: Persona; data: Data; vary?: string };

const NOW = Date.now();
const day = (offset: number) => new Date(NOW + offset * 86_400_000);
const ymd = (offset: number) => day(offset).toISOString().slice(0, 10);
export const LONG = "Nguyễn Hoàng Phạm Trần Minh Anh Bảo Châu Tôn Nữ Công Tằng";
export const UNBROKEN = "Nguyenhoangphamtranminhanhbaochautonnucongtang";
export const LONG_GROUP = "Câu lạc bộ Rubik thành phố Hồ Chí Minh và các tỉnh lân cận mùa giải cuối năm";
const NAMES = [LONG, UNBROKEN, "Huy 🧊🔥", "Lan", "Trần Thị Bình", "Lê Quốc Khánh", "Phạm Gia Bảo", "Vũ An"];
const name = (i: number) => NAMES[i % NAMES.length]! + (i >= NAMES.length ? ` ${i}` : "");
const person = (i: number) => ({ id: 900 + i, displayName: name(i), avatarUrl: "", wcaId: i % 2 ? null : `2018TEST${String(i % 100).padStart(2, "0")}`, isPrivate: i % 5 === 4 });
const rel = (over = {}) => ({ following: false, followPending: false, followsYou: false, friend: false, requestSent: false, requestReceived: false, blockedByMe: false, blockedByThem: false, ...over });
const list = <T>(n: number, make: (i: number) => T) => Array.from({ length: n }, (_, i) => make(i));
const E17 = ["333", "222", "444", "555", "666", "777", "333bf", "333fm", "333oh", "clock", "minx", "pyram", "skewb", "sq1", "444bf", "555bf", "333mbf"] as const;
export const SCRAMBLE = "R2 U' F2 D B2 U2 R2 D' L2 F2 U' R' F' L D2 B' U R' F2 D'";

const me = (ctx: Ctx) => ({ id: 1, email: "nguoi.thu.rat.dai.de.kiem.tra.tran.dong@example.test", displayName: LONG, bio: "Tài khoản giả lập cho bài quét bố cục.", avatarUrl: "", goalMs: 15_000, wcaId: ctx.vary === "no-wca" ? null : "2018TEST01", createdAt: day(-400), lastSignedIn: day(0), isAdmin: ctx.persona === "admin" });

type Post = O["feed"]["explore"]["posts"][number];
const basePost = (id: number): Omit<Post, "shared"> => {
  const kinds: Post["achievement"][] = [
    { kind: "text" },
    { kind: "pb", record: "ao5", eventId: "333", valueMs: 62_340 },
    { kind: "solve", eventId: "333", elapsedMs: 83_450, penalty: "+2", scramble: SCRAMBLE, solution: "x2 D' L F2 D' L' B D2 U' R B2 U L D2 B2 D F R U R' U' R' F R2 U' R' U'", moves: 58, splits: [{ phase: "Cross", ms: 3200 }, { phase: "F2L", ms: 9100 }, { phase: "OLL", ms: 3400 }, { phase: "PLL", ms: 2210 }] },
    { kind: "competition", roomName: LONG_GROUP, eventId: "444", format: "ao5", rank: 1, players: 12, scoreMs: 71_230 },
    { kind: "streak", days: 128 },
  ];
  return {
    id, author: person(id), achievement: kinds[id % kinds.length]!,
    text: id % 3 === 0 ? `Bài dài số ${id}. ${"Hôm nay luyện F2L cả buổi, xoay tay vẫn chậm. ".repeat(12)}https://example.test/${"a".repeat(80)}` : `Bài số ${id} #rubik @${name(id)}`,
    images: id % 4 === 1 ? [{ id: id * 10, url: "/api/feed/images/1", width: 1200, height: 800 }] : [],
    createdAt: day(-id), editedAt: id % 2 ? day(-id) : null, likeCount: 12_345, reactions: { like: 12_000, haha: 300, wow: 45 }, myReaction: id % 2 ? "like" : null, likedByMe: id % 2 === 1,
    commentCount: 1000, poll: id % 5 === 0 ? { options: [{ id: 1, label: "GAN 16 Maglev Max phiên bản kỷ niệm rất dài", votes: 1204 }, { id: 2, label: "MoYu", votes: 3 }], totalVotes: 1207, myOptionId: null } : null,
    mine: id % 6 === 1, canEdit: id % 6 === 1, canDelete: id % 6 === 1, saved: id % 2 === 0, canPin: false, pinned: id === 1, mentions: [], canShare: true, group: id % 3 === 0 ? { id: 5, name: LONG_GROUP } : null,
  };
};
const post = (id: number): Post => ({ ...basePost(id), shared: null, ...(id % 7 === 2 ? { achievement: { kind: "share", postId: 3 } as const, shared: basePost(3) } : {}) });
const posts = (ctx: Ctx, n = 8) => ({ posts: ctx.data === "empty" ? [] : list(ctx.data === "many" ? 30 : n, i => post(i + 1)), nextCursor: ctx.data === "many" ? 99 : null });

const competitionFull = (id: string, state?: string): O["wca"]["competitionInfo"] => {
  const [from, to] = state === "past" ? [-20, -19] : state === "running" ? [-1, 1] : [30, 31];
  return {
    id, name: "Giải mở rộng Thành phố Hồ Chí Minh cuối năm 2026", shortName: "HCM Open Cuối Năm 2026", startDate: ymd(from), endDate: ymd(to), city: "Thành phố Hồ Chí Minh, Quận Bình Thạnh", countryIso2: "VN",
    venue: "[Nhà thi đấu đa năng Trường Đại học Sư phạm Kỹ thuật](https://example.test)", venueAddress: "1 Đường Thử Nghiệm Rất Dài, Phường Linh Chiểu, Thành phố Thủ Đức", venueDetails: "Tầng 3, hội trường lớn", latitude: 10.85, longitude: 106.77,
    eventIds: [...E17], mainEventId: "333", registrationOpen: day(-60).toISOString(), registrationClose: day(from - 5).toISOString(), announcedAt: day(-80).toISOString(), cancelledAt: null, resultsPostedAt: state === "past" ? day(-15).toISOString() : null,
    competitorLimit: 200, entryFee: { lowestDenomination: 250000, currency: "VND" }, guestsEnabled: true, guestsPerRegistrationLimit: 2, guestsEntryFee: 0, eventsPerRegistrationLimit: 7, onTheSpotRegistration: false, onTheSpotEntryFee: null, refundPolicyPercent: 50, refundPolicyLimitDate: day(10).toISOString(), eventChangeDeadlineDate: day(12).toISOString(), waitingListDeadlineDate: day(12).toISOString(),
    qualificationResults: true, spotsLeft: 3, waitingListCount: 14, registrationFull: false, numberOfBookmarks: 320, scoretakingSoftware: "WCA Live", seriesIds: [], information: "Thông tin giải. ".repeat(30), extraRegistrationRequirements: "Mang theo CCCD hoặc giấy khai sinh. ".repeat(4), externalRegistrationPage: null, website: "https://example.test/", wcaUrl: "https://www.worldcubeassociation.org/", liveUrl: "https://live.worldcubeassociation.org/",
    delegates: [{ name: LONG, wcaId: "2016ABCD01" }, { name: "Trần Thị Bình", wcaId: "2018EFGH02" }], organizers: [{ name: UNBROKEN, wcaId: null }],
  };
};
const competitionRow = (i: number): O["wca"]["competitions"][number] => ({ ...(competitionFull(`Comp${i}`)), id: `Comp${i}`, name: i % 3 ? `Hà Nội Open ${i} 2026` : "Giải mở rộng Thành phố Hồ Chí Minh cuối năm 2026", startDate: ymd(i - 2), endDate: ymd(i - 1), countryName: "Vietnam", cityName: "Thành phố Hồ Chí Minh", venueName: "[Nhà thi đấu](https://example.test)", status: i % 4 === 3 ? "cancelled" : "approved" }) as O["wca"]["competitions"][number];
const wcaPerson = (id: string, label: string): O["wca"]["person"] => ({ wcaId: id, name: label, countryName: "Vietnam", countryIso2: "VN", avatarUrl: null, profileUrl: "https://www.worldcubeassociation.org/", competitionCount: 118, totalSolves: 12_345, medals: { gold: 104, silver: 33, bronze: 22, total: 159 }, records: { national: 12, continental: 1, world: 0, total: 13 }, personalRecords: E17.map((eventId, i) => ({ eventId, singleCentiseconds: eventId === "333mbf" ? 850_360_002 : eventId === "333fm" ? 21 : 625 + i * 3000, averageCentiseconds: eventId === "333mbf" ? null : eventId === "333fm" ? 2467 : 790 + i * 3300, singleRanks: { world: 12_345 + i, continental: 4_321, country: 12 }, averageRanks: { world: 112_345, continental: 14_321, country: 112 } })) });
const activities = list(24, i => ({ id: i + 1, parentId: i % 4 === 3 ? i : null, name: i % 4 === 3 ? `3x3x3 Cube, Round 1, Group ${i}` : `${["Rubik's Cube", "4x4x4 Cube", "Lunch / Nghỉ trưa kéo dài", "Megaminx"][i % 4]}, Round 1`, code: i % 4 === 2 ? "other-lunch" : `${E17[i % 17]}-r1${i % 4 === 3 ? "-g1" : ""}`, startTime: new Date(NOW + 30 * 86_400_000 + i * 1_800_000).toISOString(), endTime: new Date(NOW + 30 * 86_400_000 + (i + 1) * 1_800_000).toISOString(), roomName: i % 2 ? "Sân phụ tầng hai" : "Sân chính", roomColor: "#304a96", venueName: "Nhà thi đấu đa năng", timezone: "Asia/Ho_Chi_Minh" }));
const schedule = (): O["wca"]["competitionSchedule"] => ({ timezone: "Asia/Ho_Chi_Minh", activities, competitorCount: 187, me: { registrantId: 12, wcaId: "2018TEST01", name: LONG, status: "accepted", eventIds: ["333", "222"], assignments: [{ activityId: 4, assignmentCode: "competitor", stationNumber: 12 }], agenda: [{ activityId: 4, assignmentCode: "competitor", stationNumber: 12, activity: activities[3]! }] } });
const roundRows = E17.map((eventId, i) => ({ id: `${eventId}-r1`, eventId: eventId as string, round: 1, format: i % 2 ? "3" : "a", timeLimitCentiseconds: 60_000, timeLimitCumulative: i % 5 === 0, cutoff: { attempts: 2, centiseconds: 6_000 }, advancement: { type: "ranking", level: 16 }, scrambleSetCount: 6 }));
const liveRows = (n: number): O["wca"]["liveRound"]["rows"] => list(n, i => ({ position: i + 1, name: i ? `${name(i)}` : LONG, wcaId: `2020TEST${String(i + 1).padStart(2, "0")}`, countryIso2: "VN", attempts: ["1:02.34", "9.12", "DNF", "8.50", "11:09.90"].map((text, a) => ({ text, mark: a === 1 ? "best" as const : a === 2 ? "worst" as const : null })), average: "1:02.34", best: "9.12", singleRecord: i === 0 ? "NR" : null, averageRecord: i === 0 ? "AsR" : null, advancing: i < 16, advancingQuestionable: i === 15 }));
const totals = (i: number) => ({ solves: 5 - (i % 2), score: i === 5 ? null : 10_870 + i * 13_000, best: 8_120 + i * 1000, lastResult: { elapsedMs: 72_340 + i, penalty: "+2" as const, multiBlindAttempted: null, multiBlindSolved: null, multiBlindScore: null, roundSequence: 2 }, currentResult: { elapsedMs: 72_340 + i, inspectionMs: 0, penalty: "+2" as const, multiBlindAttempted: null, multiBlindSolved: null, multiBlindScore: null, submittedAt: day(0) } });
const seat = (i: number) => ({ accountId: i ? 900 + i : 1, displayName: name(i), avatarUrl: "", role: (i === 6 ? "spectator" : i === 1 ? "moderator" : "player") as "player" | "spectator" | "moderator", joinedAt: day(0), lastSeen: day(0) });
const room = (status: "waiting" | "active" | "finished", eventId = "333", i = 1) => ({ id: i, code: i === 1 ? "ABCD" : `RM${i}X`, name: i % 2 ? LONG_GROUP : `Phòng ${i}`, hostAccountId: 1, status, format: "ao5" as const, eventId, multiBlindCubes: 2, maxPlayers: 12, currentRound: status === "waiting" ? 0 : 2, createdAt: day(-1), updatedAt: day(0) });
const roomState = (vary = "active"): O["competition"]["state"] => {
  const [status, flag] = vary.split(":");
  const st = (status === "waiting" || status === "finished" ? status : "active") as "waiting" | "active" | "finished";
  const host = flag !== "player";
  return {
    room: room(st, status === "minx" ? "minx" : status === "777" ? "777" : "333"), members: list(8, seat), isHost: host, isSpectator: flag === "spectator", isModerator: flag === "moderator", onlineSpectatorCount: 1, onlineSpectators: [seat(6)], roundLimit: 5, canStartRound: host,
    activeRound: st === "waiting" ? null : { id: 9, sequence: 2, scramble: status === "777" ? list(100, i => ["3Rw2", "Uw'", "3Fw", "B2", "Dw"][i % 5]).join(" ") : SCRAMBLE, scrambleBundle: [SCRAMBLE], startedAt: day(0) },
    players: list(6, i => ({ ...seat(i), ...totals(i), ...(i === 0 && status !== "submitted" ? { currentResult: null } : {}) })),
    standings: list(6, i => ({ ...seat(i), ...totals(i), rank: i + 1 })),
    messages: list(12, i => ({ id: i + 1, accountId: i % 2 ? 1 : 900 + i, content: i % 3 ? "Chào cả phòng 👋" : `Tin nhắn dài ${"abc ".repeat(40)}${"x".repeat(60)}`, createdAt: day(0), displayName: name(i), avatarUrl: "" })),
    moderationLogs: [{ id: 1, action: "remove_spectator", reason: "Nói chuyện ngoài lề", createdAt: day(0), actorAccountId: 1, actorDisplayName: LONG, targetAccountId: 950, targetDisplayName: UNBROKEN }],
    integrityFlags: [{ accountId: 902, displayName: name(2), roundSequence: 1, elapsedMs: 900, penalty: "none", flags: ["impossible_time", "too_fast"] }],
  };
};
const report = (i: number): O["admin"]["reports"][number] => ({ id: i, reporter: i % 3 ? person(i) : null, reporterId: 901, targetType: ["post", "comment", "account", "message", "group"][i % 5]!, targetId: i, reason: "spam", details: i % 2 ? "Nội dung quảng cáo lặp lại nhiều lần. ".repeat(6) : "", status: "open", resolution: "", autoHidden: i % 2 === 0, createdAt: day(-i), resolvedAt: null, target: { author: { ...person(i), lockedAt: i % 4 ? null : day(-1) }, text: `Nội dung bị báo cáo ${"dài ".repeat(60)}${"x".repeat(80)}`, hiddenAt: i % 2 ? null : day(-1), postId: 3, gone: i % 5 === 4 } });
const rows2 = <K extends string>(eventId: K) => ({ eventId, type: "average" as const, rows: list(12, i => ({ rank: i + 1, person: person(i), valueMs: 9_870 + i * 14_320, isMe: i === 3 })) });
const group = (vary?: string): O["groups"]["get"] => ({ id: 5, name: LONG_GROUP, description: "Giới thiệu rất dài của nhóm. ".repeat(12), joinPolicy: vary?.includes("invite") ? "invite" : "open", memberCount: 1234, createdAt: day(-300), myRole: vary?.includes("owner") ? "owner" : vary?.includes("none") ? null : "member", canRead: !vary?.includes("invite"), invited: false });
const compEvents: O["groupComps"]["get"]["events"] = [{ eventId: "333", format: "ao5" }, { eventId: "444", format: "mo3" }, { eventId: "minx", format: "ao5" }, { eventId: "333bf", format: "bo3" }];
const rankRow = (i: number, value = 625): { personId: string; name: string; countryIso2: string; value: number } => ({ personId: `2016ABCD${String(i).padStart(2, "0")}`, name: name(i), countryIso2: "VN", value: value + i * 400 });
const wcaAwards = (): O["awards"]["wca"] => ({ year: 2026, years: [2026, 2025, 2024], data: { year: 2026, exportDate: "2026-12-25", vn: { fastest: E17.map(eventId => ({ eventId, single: list(3, i => rankRow(i)), average: list(3, i => rankRow(i, 790)) })), competitions: list(5, i => rankRow(i, 18)), records: list(5, i => rankRow(i, 3)), medals: list(5, i => ({ ...rankRow(i, 10), medals: [5, 3, 2] as [number, number, number] })), improved: list(5, i => rankRow(i, 30)), rookie: list(5, i => rankRow(i, 900)) }, world: { fastest: E17.map(eventId => ({ eventId, single: list(3, i => rankRow(i)), average: list(3, i => rankRow(i, 790)) })), records: list(5, i => rankRow(i, 3)) } } });
const conversation = (i: number): O["chat"]["conversations"][number] => ({ id: 10 + i, kind: i % 3 === 2 ? "group" : "direct", groupId: i % 3 === 2 ? 5 : null, groupName: i % 3 === 2 ? LONG_GROUP : null, person: i % 3 === 2 ? null : person(i), online: i === 0, lastMessage: { content: `Tin gần nhất ${"dài ".repeat(20)}`, hidden: false, recalled: false, hasImage: false, createdAt: day(-i), mine: i % 2 === 0 }, unread: i === 1 ? 128 : 0, muted: i === 3, mutedUntil: null });
const message = (i: number): O["chat"]["messages"]["messages"][number] => ({ id: i, author: i % 2 ? { id: 1, displayName: LONG, avatarUrl: "", wcaId: null, isPrivate: false } : person(0), content: i % 4 === 0 ? `Tin dài ${"rất dài ".repeat(30)}${"x".repeat(90)}` : `Tin ${i} 😀`, hidden: false, recalled: i === 7, image: null, createdAt: day(-0.01 * (30 - i)), mine: i % 2 === 1, reactions: { like: 3, haha: 1, wow: 0 }, myReaction: null, replyTo: i === 5 ? { id: 2, unavailable: false, author: { id: 900, displayName: LONG }, content: "Tin 2", hasImage: false } : null, mentions: [], mentionsMe: false, pinned: i === 3, forwarded: i === 9, edited: i === 11, canEdit: i % 2 === 1 });
const exportStats = (): O["wca"]["exportVnStats"] => ({ mostCompetitions: list(8, i => ({ personId: rankRow(i).personId, name: name(i), count: 118 - i })), mostNationalRecords: list(8, i => ({ personId: rankRow(i).personId, name: name(i), count: 40 - i })), podiums: list(8, i => ({ personId: rankRow(i).personId, name: name(i), gold: 104, silver: 33, bronze: 22 })), oldestNationalRecords: list(8, i => ({ eventId: E17[i]!, type: "single", value: 1234 + i * 5000, personId: rankRow(i).personId, name: name(i), competitionId: "HCMOpenCuoiNam2016", date: "2016-04-02" })), biggestCompetitions: list(8, i => ({ competitionId: `VietnamChampionship20${16 + i}`, date: "2024-04-02", count: 300 - i })) });
const timerPlayer = (i: number) => ({ rank: i + 1, accountId: 900 + i, displayName: name(i), avatarUrl: null, points: 12_128 - i, wins: 112, rooms: 330 });
const NOTIFICATION_KINDS = ["message", "follow", "like", "comment", "friend_request", "group_invite", "room_invite", "award"] as const;

type Handlers = { [P in Paths<O>]?: (input: any, ctx: Ctx) => At<O, P> };
const empty = (ctx: Ctx) => ctx.data === "empty";
const some = <T>(ctx: Ctx, n: number, make: (i: number) => T): T[] => (empty(ctx) ? [] : list(ctx.data === "many" ? n * 6 : n, make));

export const handlers: Handlers = {
  "cfopAccount.me": (_, ctx) => (ctx.persona === "guest" ? null : me(ctx)),
  "cfopAccount.cloudState.get": () => null,
  "cfopAccount.background.get": () => ({ updatedAt: null, image: null }),
  "cfopAccount.facebookConfigured": () => true,
  "cfopAccount.googleConfigured": () => true,
  "cfopAccount.wca.loginStatus": () => ({ configured: true }),
  "cfopAccount.wca.oauthStatus": () => ({ configured: true }),
  "cfopAccount.identities": () => [{ provider: "google", email: "nguoi.thu.rat.dai.de.kiem.tra.tran.dong@example.test", createdAt: day(-300) }],
  "cfopAccount.sessions.list": () => ({ currentDeviceType: "phone", sessions: list(5, i => ({ current: i === 0, id: i + 1, deviceType: i % 2 ? "desktop" : "phone", clientKind: "browser", os: "Windows 11 Home Single Language", browser: "Microsoft Edge", ipMasked: "2001:0db8:85a3:0000:xxxx:xxxx", createdAt: day(-i), lastSeenAt: day(-i) })) }),
  "cfopAccount.wca.profile": () => wcaPerson("2018TEST01", LONG),
  "cfopAccount.wca.myCompetitions": (_, ctx) => ({ wcaId: "2018TEST01", upcoming: some(ctx, 2, i => ({ status: i ? "upcoming" as const : "ongoing" as const, competition: competitionFull(`Up${i}`, i ? undefined : "running"), summary: null })), past: { total: 12, items: some(ctx, 6, i => ({ status: "past" as const, competition: competitionFull(`Past${i}`, "past"), summary: { competitionId: `Past${i}`, events: 7, rounds: 12, podiums: 2, recency: i } })) } }),
  "cfopAccount.wca.competitionAgenda": () => schedule(),
  "cfopAccount.wca.competitionDetail": () => ({ competition: competitionFull("Up1"), rounds: roundRows, registrations: { total: 187, byEvent: { "333": 187, "222": 120 } }, schedule: activities.map(a => ({ code: a.code, name: a.name, eventId: "333", round: 1, room: a.roomName, startTime: a.startTime, endTime: a.endTime, timezone: a.timezone })), registeredEventIds: ["333", "222"], results: [{ eventId: "333", roundTypeId: "f", position: 1, best: 625, average: 790, attempts: [625, 800, 790, 780, -1], singleRecord: "NR", averageRecord: null }] }),
  "admin.openCount": () => ({ count: 7 }),
  "admin.reports": (_, ctx) => some(ctx, 7, i => report(i + 1)),
  "admin.lockedAccounts": (_, ctx) => some(ctx, 5, i => ({ ...person(i), email: `rat.dai.${UNBROKEN.toLowerCase()}@example.test`, lockedAt: day(-3), lockReason: "Đăng nội dung quảng cáo nhiều lần dù đã nhắc" })),
  "admin.backupStatus": (_, ctx) => ({ mailReady: !empty(ctx), recipients: empty(ctx) ? [] : ["a.rat.dai.de.kiem.tra.tran.dong@example.test"], hasKey: !empty(ctx), keyCreatedAt: empty(ctx) ? null : NOW, lastSuccessAt: empty(ctx) ? null : NOW, lastSizeBytes: empty(ctx) ? null : 12_345_678, lastError: null }),
  "alerts.feed": (_, ctx) => some(ctx, 3, i => ({ id: i + 1, createdAt: NOW - i * 3_600_000, payload: { kind: "record", tag: "NR", type: "single", eventId: "333", value: 512, personName: LONG, wcaId: "2016ABCD01", countryIso2: "VN", continentId: "_Asia", competitionId: "Comp1", competitionName: "Hà Nội Open 2026" } })),
  "algorithms.list": (_, ctx) => some(ctx, 3, i => ({ id: i + 1, algorithm: "R U2 R' U' R U' R' L' U' L U' L' U2 L", adopters: 1200 - i })),
  "awards.current": (_, ctx) => {
    const v = ctx.vary ?? "open";
    const [opensAt, closesAt] = v === "before" ? [NOW + 3 * 86_400_000, NOW + 18 * 86_400_000] : v === "closed" ? [NOW - 30 * 86_400_000, NOW - 86_400_000] : [NOW - 86_400_000, NOW + 14 * 86_400_000];
    return { year: 2026, opensAt, closesAt, canVote: ctx.persona === "guest" ? "signin" : v === "before" ? "notOpen" : v === "tooNew" ? "tooNew" : "yes",
      data: empty(ctx) ? [] : (["fastest333", "fastest222", "fastest444", "fastest333oh", "fastestpyram", "fastestskewb"] as const).map(category => ({ category, leaders: list(3, i => ({ value: 6_250 + i * 60_000, postId: null, displayName: name(i), avatarUrl: null, accountId: 900 + i })) })),
      votes: (["cuber", "vncuber", "breakthrough", "female", "creator", "contributor", "moment", "cube3x3", "cubeBudget"] as const).map(category => ({ category, mine: category === "cuber" ? 2 : null, nominees: empty(ctx) ? [] : list(6, i => ({ id: i + 1, name: name(i), note: "Kỷ lục quốc gia 3x3 single, vô địch ba giải lớn trong năm, giúp nhiều người mới", url: "https://example.test/" })) })) };
  },
  "awards.hall": (_, ctx) => some(ctx, 1, () => ({ year: 2025, winners: list(4, i => ({ id: i + 1, year: 2025, category: (["cuber", "vncuber", "fastest333", "voter"] as const)[i]!, accountId: 900 + i, name: name(i), value: 6250, postId: null, displayName: name(i), avatarUrl: "" })) })),
  "awards.wca": (_, ctx) => (empty(ctx) ? { year: 2026, years: [], data: null } : wcaAwards()),
  "awards.forAccount": (_, ctx) => some(ctx, 2, i => ({ year: 2025, category: i ? "voter" as const : "oracle" as const })),
  "chat.conversations": (_, ctx) => some(ctx, 6, conversation),
  "chat.group": () => ({ conversationId: 30 }),
  "chat.thread": (input, ctx) => ({ id: Number(input?.conversationId ?? 10), kind: ctx.vary === "groupchat" || input?.conversationId === 30 ? "group" : "direct", person: input?.conversationId === 30 ? null : { ...person(0), canSend: ctx.vary !== "blocked" }, online: true, group: input?.conversationId === 30 ? { id: 5, name: LONG_GROUP, memberCount: 1234 } : null, canSend: ctx.vary !== "blocked", reads: [29], muted: false, mutedUntil: null, lastRead: 25, pins: [{ id: 3, author: { id: 900, displayName: LONG }, content: "Tin được ghim rất dài ".repeat(5), hasImage: false, pinnedAt: day(0) }], canPin: true }),
  "chat.messages": (_, ctx) => ({ messages: some(ctx, 30, i => message(30 - i)).slice(0, 60), nextCursor: null }),
  "chat.mentionCandidates": () => ({ people: list(5, person) }),
  "chat.search": () => ({ results: list(5, i => ({ mine: false, id: i + 1, author: person(i), content: "Kết quả tìm ".repeat(8), createdAt: day(-i) })) }),
  "chat.seenBy": () => ({ people: list(5, person) }),
  "chat.unreadCount": () => 128,
  "competition.listMine": (_, ctx) => some(ctx, 4, i => ({ room: room(i % 2 ? "active" : "waiting", "333", i + 1), joinedAt: day(-1) })),
  "competition.history": (_, ctx) => some(ctx, 4, i => ({ room: room("finished", "333", i + 1), roundLimit: 5, standings: list(5, k => ({ ...seat(k), ...totals(k), rank: k + 1 })), myRank: 1, myScore: 10_870 })),
  "competition.playerHistory": (_, ctx) => some(ctx, 4, i => { const { code: _c, ...r } = room("finished", "333", i + 1); const res = (k: number, seq: number) => ({ displayName: name(k), avatarUrl: "", accountId: 900 + k, roundId: seq, elapsedMs: 72_340 + seq, inspectionMs: 0, penalty: "none" as const, multiBlindAttempted: null, multiBlindSolved: null, multiBlindScore: null, submittedAt: day(-2), roundSequence: seq }); return { room: r, joinedAt: day(-3), roundLimit: 5, standings: list(4, k => ({ history: list(5, s => res(k, s + 1)), rank: k + 1, accountId: 900 + k, displayName: name(k), avatarUrl: "", solves: 5, score: 72_340, best: 71_000, lastResult: res(k, 5) })), results: list(5, s => ({ ...res(0, s + 1), roomId: r.id })), myRank: 1, myScore: 72_340 }; }),
  "competition.leaderboard": (input, ctx) => ({ players: some(ctx, 10, timerPlayer), mine: ctx.persona === "guest" || empty(ctx) ? null : { ...timerPlayer(41), displayName: LONG }, period: input?.period ?? "week", eventId: input?.eventId ?? null, startAt: day(-2), endAt: day(5) }),
  "competition.preview": (_, ctx) => ({ name: LONG_GROUP, eventId: "333", format: "ao5", hostName: LONG, playerCount: 12, closed: ctx.vary === "full" ? "full" : null }),
  "competition.state": (_, ctx) => roomState(ctx.vary),
  "daily.today": (_, ctx) => ({ dateKey: ymd(0), weekStart: ymd(-1), events: E17.filter(id => !["333fm", "333mbf"].includes(id)).map(eventId => ({ eventId: eventId as "333", mine: ctx.persona !== "guest" && ctx.vary === "done" ? { elapsedMs: 72_340, penalty: "+2" as const } : null })) }),
  "daily.scramble": () => ({ dateKey: ymd(0), scramble: SCRAMBLE }),
  "daily.pastScramble": () => ({ dateKey: ymd(-1), scramble: SCRAMBLE }),
  "daily.me": (_, ctx) => ({ streak: empty(ctx) ? 0 : 128, bestStreak: 365, totalDays: 1200, recent: some(ctx, 7, i => ({ dateKey: ymd(-i), eventId: "333", elapsedMs: 72_340, penalty: "none" as const })), history: some(ctx, 20, i => ({ dateKey: ymd(-i), eventId: "333", elapsedMs: 72_340 + i, penalty: "none" as const })) }),
  "daily.leaderboard": (input, ctx) => ({ dateKey: ymd(0), period: input?.period ?? "day", total: 1204, top: some(ctx, 12, i => ({ accountId: 900 + i, displayName: name(i), avatarUrl: null, elapsedMs: 9_870 + i * 20_000, penalty: i % 3 ? "none" as const : "+2" as const, days: 7, rank: i + 1 })), myRank: ctx.vary === "done" ? 412 : null, scope: "all" }),
  "feed.explore": (_, ctx) => posts(ctx), "feed.home": (_, ctx) => posts(ctx), "feed.saved": (_, ctx) => posts(ctx), "feed.tag": (_, ctx) => posts(ctx), "feed.account": (_, ctx) => posts(ctx, 5), "feed.group": (_, ctx) => posts(ctx, 5),
  "feed.post": (_, ctx) => post(ctx.vary === "share" ? 2 : ctx.vary === "poll" ? 5 : 1),
  "feed.comments": (_, ctx) => ({ comments: some(ctx, 8, i => ({ id: i + 1, postId: 1, parentId: i % 3 === 2 ? i : null, content: i % 2 ? "Hay quá 👏" : `Bình luận dài ${"nội dung ".repeat(25)}${"y".repeat(70)}`, mentions: [], likeCount: 1204, likedByMe: i % 2 === 0, createdAt: day(-1), editedAt: i === 1 ? day(0) : null, author: person(i), mine: i === 1, canEdit: i === 1, canDelete: i === 1 })), nextCursor: null }),
  "feed.top": (_, ctx) => ({ posts: some(ctx, 3, i => post(i + 1)) }),
  "feed.trendingTags": (_, ctx) => ({ tags: some(ctx, 6, i => ({ tag: ["rubik", "luyentapmoingaykhongngungnghi", "f2l", "wca", "pb", "sub10"][i % 6]!, posts: 1204 - i })) }),
  "feed.tagSuggest": () => ({ tags: [{ tag: "rubik", posts: 12 }] }),
  "feed.mentionCandidates": () => ({ people: list(4, person) }),
  "feedback.bugReportStatus": (_, ctx) => ({ email: ctx.vary !== "mail-off" }),
  "friends.invites": (_, ctx) => some(ctx, 1, i => ({ id: i + 1, createdAt: day(0), room: { code: "ABCD", name: LONG_GROUP, eventId: "333", format: "ao5" as const, status: "waiting" as const }, from: person(0) })),
  "friends.leaderboard": (_, ctx) => ({ ...rows2("333"), friendCount: 12, ...(empty(ctx) ? { rows: [], friendCount: 0 } : {}) }),
  "groupComps.list": (_, ctx) => ({ canManage: true, comps: some(ctx, 4, i => ({ id: i + 1, name: i % 2 ? "Giải tháng 12" : LONG_GROUP, heldOn: ymd(-i), events: compEvents, competitorCount: 48 })) }),
  "groupComps.get": (_, ctx) => ({ id: 1, groupId: 5, groupName: LONG_GROUP, groupJoinPolicy: "open", canManage: ctx.vary === "manage", name: LONG_GROUP, heldOn: ymd(-1), events: compEvents, competitors: some(ctx, 12, i => ({ id: i + 1, name: name(i) })), results: empty(ctx) ? [] : list(12, i => ({ competitorId: i + 1, eventId: "333", attempts: i > 8 ? [null, null, null, null, null] : list(5, a => ({ ms: 62_340 + i * 1000 + a, penalty: (["none", "+2", "DNF", "none", "DNS"] as const)[a]! })) })) }),
  "groups.get": (_, ctx) => group(ctx.vary),
  "groups.mine": (_, ctx) => some(ctx, 4, i => ({ ...group(), id: 5 + i, name: i % 2 ? "CLB Rubik Đà Nẵng" : LONG_GROUP, role: "member" as const })).map(({ myRole: _a, canRead: _b, invited: _c, ...g }) => g as O["groups"]["mine"][number]),
  "groups.search": (_, ctx) => some(ctx, 6, i => ({ id: 20 + i, name: i % 2 ? "Hội cuber Hà Nội" : LONG_GROUP, description: "Mô tả nhóm ".repeat(10), joinPolicy: i % 3 ? "open" as const : "invite" as const, memberCount: 1234, createdAt: day(-90) })),
  "groups.invites": (_, ctx) => some(ctx, 1, i => ({ id: i + 1, createdAt: day(0), group: { id: 8, name: LONG_GROUP, description: "", joinPolicy: "invite" as const, memberCount: 30, createdAt: day(-90) }, from: person(1) })),
  "groups.members": (_, ctx) => some(ctx, 20, i => ({ person: person(i), role: i === 0 ? "owner" as const : i < 3 ? "admin" as const : "member" as const, joinedAt: day(-i) })),
  "groups.leaderboard": (_, ctx) => ({ ...rows2("333"), memberCount: 1234, ...(empty(ctx) ? { rows: [] } : {}) }),
  "groups.events": (_, ctx) => some(ctx, 3, i => ({ id: i + 1, title: i % 2 ? "Offline cuối tuần" : LONG_GROUP, place: "Quán cà phê số 1 Đường Thử Nghiệm Rất Dài, Quận Bình Thạnh", startsAt: day(3 + i), goingCount: 24, going: i === 0, creator: { id: 900, displayName: LONG }, canDelete: true, canEdit: true })),
  "groups.eventGoing": () => ({ total: 24, people: list(12, person) }),
  "groups.ohWeek": (_, ctx) => ({ weekStart: ymd(-1), endsAt: day(5), scrambles: list(5, () => SCRAMBLE), member: true, mine: empty(ctx) ? null : { attempts: list(5, i => ({ elapsedMs: 32_340 + i, penalty: "none" as const })), averageMs: 72_340, bestMs: 32_340, rank: 4 }, total: 12, rows: some(ctx, 8, i => ({ rank: i + 1, person: { id: 900 + i, displayName: name(i), avatarUrl: null }, isMe: i === 3, attempts: list(5, a => ({ elapsedMs: 72_340 + a, penalty: "none" as const })), averageMs: 72_340 + i, bestMs: 32_000 })) }),
  "notifications.list": (_, ctx) => some(ctx, 8, i => ({ id: i + 1, kind: NOTIFICATION_KINDS[i % 8]!, count: 3, snippet: "Đoạn trích nội dung rất dài ".repeat(3), updatedAt: NOW - i * 3_600_000, read: i > 3, actor: { id: 900 + i, displayName: name(i), avatarUrl: "" }, ref: { postId: 1, postGroupId: null, postAuthorId: 1, groupId: 5, groupName: LONG_GROUP, roomCode: "ABCD", conversationId: 10, report: null } })),
  "notifications.unreadCount": () => 128,
  "notifications.settings": () => ({ disabled: ["like"] }),
  "podium.competitions": (_, ctx) => ({ upcoming: some(ctx, 3, i => ({ id: `Comp${i}`, name: i ? `Hà Nội Open ${i}` : "Giải mở rộng Thành phố Hồ Chí Minh cuối năm 2026", startDate: ymd(5 + i), endDate: ymd(6 + i), city: "Hồ Chí Minh" })), recent: some(ctx, 3, i => ({ id: `Old${i}`, name: `Đà Nẵng Open ${i}`, startDate: ymd(-20), endDate: ymd(-19), settled: i > 0 })) }),
  "podium.competition": (input, ctx) => { const id = String(input?.id ?? "Comp0"); const settled = id.startsWith("Old"); return { id, name: "Giải mở rộng Thành phố Hồ Chí Minh cuối năm 2026", eventIds: [...E17], lockAt: NOW + (settled ? -20 : 5) * 86_400_000, locked: settled || ctx.vary === "locked", settled, mine: ctx.persona === "guest" ? [] : [{ eventId: "333", points: settled ? 11 : null, picks: list(3, i => ({ name: name(i), wcaId: `2018TEST0${i}` })) }], counts: { "333": 1204, "222": 12 }, results: settled ? E17.map(eventId => ({ eventId: eventId as string, podium: list(3, i => ({ name: name(i), wcaId: `2018TEST0${i}`, position: i + 1 })) })) : [] }; },
  "podium.leaderboard": (_, ctx) => some(ctx, 12, i => ({ points: 1204 - i, perfect: 12, accountId: 900 + i, displayName: name(i), avatarUrl: "" })),
  "podium.badges": (_, ctx) => some(ctx, 2, i => ({ badge: i ? "seer" as const : "perfect" as const, count: 128 })),
  "push.config": () => ({ enabled: false, publicKey: null, native: { android: false, ios: false } }),
  "push.dailyStatus": () => ({ subscribed: false, daily: false }),
  "social.privacy": () => ({ province: "", isPrivate: true, messagePolicy: "friends", activityVisibility: "everyone", autoPostAchievements: true }),
  "social.blocked": (_, ctx) => some(ctx, 3, person),
  "social.overview": (_, ctx) => ({ friends: some(ctx, 6, i => ({ ...person(i), relation: rel({ friend: true, following: true }) })), following: some(ctx, 4, i => ({ ...person(i), relation: rel({ following: true }) })), followers: some(ctx, 4, i => ({ ...person(i), relation: rel({ followsYou: true }) })), incomingFriendRequests: some(ctx, 3, i => ({ ...person(i), mutualFriends: 12, relation: rel({ requestReceived: true }) })), outgoingFriendRequests: some(ctx, 2, i => ({ ...person(i), relation: rel({ requestSent: true }) })), followRequests: some(ctx, 2, i => ({ ...person(i), relation: rel({ followsYou: true }) })) }),
  "social.profile": (_, ctx) => {
    const base = { ...person(0), canMessage: true };
    if (ctx.vary === "private") return { self: false, limited: true, relation: rel(), canMessage: false, id: base.id, displayName: LONG, avatarUrl: "", isPrivate: true };
    return { self: ctx.vary === "self", limited: false, relation: rel(ctx.vary === "friend" ? { friend: true, following: true, followsYou: true } : {}), canMessage: true, bio: `Giới thiệu dài ${"nội dung ".repeat(15)}`, wcaId: "2018TEST00", province: "Thành phố Hồ Chí Minh", createdAt: day(-500), counts: { followers: 12_345, following: 1_234, friends: 456 }, mutual: ctx.persona === "guest" ? null : { friendCount: 12, friends: list(3, person), groupCount: 2, groups: [{ id: 5, name: LONG_GROUP }] }, id: base.id, displayName: LONG, avatarUrl: "", isPrivate: false };
  },
  "social.stats": (_, ctx) => (empty(ctx) ? null : { bests: E17.map((eventId, i) => ({ eventId: eventId as string, singleMs: 6_250 + i * 60_000, averageMs: 7_900 + i * 60_000 })), daily: { streak: 128, bestStreak: 365, totalDays: 1200 } }),
  "social.search": (_, ctx) => some(ctx, 6, i => ({ ...person(i), relation: rel() })),
  "social.suggestions": (_, ctx) => some(ctx, 5, i => ({ ...person(i), relation: rel(), mutualFriends: 12, reasons: [{ kind: "group" as const, groupId: 5, name: LONG_GROUP, count: 12 }, { kind: "province" as const, province: "Thành phố Hồ Chí Minh" }] })),
  "social.provinceSuggestions": (_, ctx) => ({ viewerId: 1, status: "ready", people: some(ctx, 4, i => ({ ...person(i), relation: rel(), mutualFriends: 3, reasons: [{ kind: "province" as const, province: "Hà Nội" }] })) }),
  "wca.community": (_, ctx) => ({ delegates: some(ctx, 12, i => ({ wcaId: `2016ABCD0${i % 10}`, name: name(i), status: "delegate", location: "Thành phố Hồ Chí Minh", countryIso2: "VN", countryName: "Vietnam", avatarUrl: null, profileUrl: "https://example.test/" })), teams: some(ctx, 3, i => ({ name: `WCA Results Assistants and Regulations Team ${i}`, members: list(6, k => ({ name: name(k), wcaId: `2016ABCD0${k}`, status: "member" })) })) }),
  "wca.compare": (input) => ({ a: wcaPerson(input?.a ?? "2016ABCD01", LONG), b: wcaPerson(input?.b ?? "2018EFGH02", "Trần Thị Bình"), events: E17.map((eventId, i) => ({ eventId: eventId as string, single: { a: 625 + i * 3000, b: 710 + i * 2900 }, average: { a: 790 + i * 3000, b: null } })), headToHead: { rounds: 112, aWins: 80, bWins: 30, ties: 2, competitions: 41, byEvent: E17.map(eventId => ({ eventId: eventId as string, rounds: 12, aWins: 8, bWins: 4 })), recent: list(8, i => ({ competitionId: `GiaiMoRongHoChiMinh20${i + 10}`, eventId: "333", roundTypeId: "f", aPos: 2, bPos: 115 })) } }),
  "wca.competitionInfo": (input, ctx) => competitionFull(String(input?.id ?? "Comp1"), ctx.vary),
  "wca.competitionResults": (_, ctx) => ({ events: empty(ctx) ? [] : E17.slice(0, 8).map(eventId => ({ eventId: eventId as string, rounds: ["1", "f"].map(roundTypeId => ({ roundTypeId, formatId: "a", rows: list(24, i => ({ pos: i + 1, name: name(i), wcaId: `2016ABCD${i}`, countryIso2: "VN", best: 6_250 + i, average: 7_900 + i, attempts: [6_250, 8_000, 7_900, -1, 67_800], singleRecord: i ? null : "NR", averageRecord: null })) })) })), resultCount: 900 }),
  "wca.competitionRounds": () => roundRows,
  "wca.competitionSchedule": (_, ctx) => (empty(ctx) ? { timezone: null, activities: [], competitorCount: 0, me: null } : schedule()),
  "wca.competitionScrambles": (_, ctx) => (empty(ctx) ? null : { events: ["333", "777", "minx", "sq1", "clock"].map(eventId => ({ eventId, rounds: [{ roundTypeId: "f", groups: [{ id: "A", scrambles: list(5, () => eventId === "777" ? list(100, i => ["3Rw2", "Uw'", "3Fw"][i % 3]).join(" ") : eventId === "minx" ? list(7, () => "R++ D-- R-- D++ R++ D++ R-- D-- R++ D++ U'").join("\n") : SCRAMBLE), extras: [SCRAMBLE] }] }] })) }),
  "wca.competitions": (_, ctx) => some(ctx, 14, competitionRow),
  "wca.countries": () => [{ id: "Vietnam", iso2: "VN", name: "Vietnam", continentId: "_Asia" }, { id: "USA", iso2: "US", name: "United States", continentId: "_North America" }],
  "wca.exportMeta": () => ({ exportDate: "2026-12-25T00:00:00Z", formatVersion: "v2.0.0", ingestedAt: NOW, scrambles: true, countryRanks: true, continentRanks: true, awards: 1, packed: true }),
  "wca.exportRanking": (_, ctx) => ({ entries: some(ctx, 40, i => ({ rank: i + 1, personId: `2016ABCD${String(i).padStart(2, "0")}`, name: name(i), countryIso2: "VN", best: 500 + i * 300 })) }),
  "wca.exportVnStats": exportStats,
  "wca.exportWrHistory": () => ({ steps: list(14, i => ({ value: 1200 - i * 50, personId: `2003ABCD0${i % 10}`, name: name(i), competitionId: `WorldChampionship20${10 + i}`, date: `20${10 + i}-08-23` })) }),
  "wca.liveCompetition": (input, ctx) => ({ id: String(input?.id ?? "HCM2026"), name: "Giải mở rộng Thành phố Hồ Chí Minh cuối năm 2026", timezone: "Asia/Ho_Chi_Minh", rounds: some(ctx, 9, i => ({ id: `r${i + 1}`, eventId: E17[i]!, eventName: ["3x3x3 Cube", "2x2x2 Cube", "4x4x4 Cube"][i % 3]!, number: 1 + (i % 3), status: (["live", "done", "upcoming"] as const)[i % 3]!, startsAt: day(0).toISOString() })) }),
  "wca.liveRound": (input) => ({ roundId: String(input?.roundId ?? "r1"), attemptCount: 5, sortBy: "average", rows: liveRows(32), updatedAt: day(0).toISOString() }),
  "wca.person": (input) => wcaPerson(String(input?.wcaId ?? "2016ABCD01"), LONG),
  "wca.psychSheet": (input, ctx) => ({ eventId: input?.eventId ?? "333", sortBy: "average", rows: some(ctx, 30, i => ({ pos: i + 1, name: name(i), wcaId: i % 7 ? `2016ABCD${String(i).padStart(2, "0")}` : null, countryIso2: "VN", single: { best: 625 + i * 700, rank: 12_345 }, average: { best: 790 + i * 700, rank: 112_345 } })) }),
  "wca.recentRecords": (_, ctx) => some(ctx, 14, i => ({ id: String(i), tag: ["WR", "CR", "NR"][i % 3]!, type: i % 2 ? "single" as const : "average" as const, eventId: E17[i % 17]!, attemptResult: 512 + i * 5000, personName: name(i), wcaId: "2016ABCD01", countryIso2: "VN", competitionId: "Comp1", competitionName: "Giải mở rộng Thành phố Hồ Chí Minh cuối năm 2026", enteredAt: day(-i).toISOString() })),
  "wca.records": () => { const rows = E17.map((eventId, i) => ({ eventId: eventId as string, single: 313 + i * 3000, average: eventId === "333mbf" ? null : 409 + i * 3000 })); return { world: rows, continents: [{ id: "_Asia", name: "Asia", records: rows }], countries: [{ name: "Vietnam", iso2: "VN", records: rows }] }; },
  "wca.regulations": (_, ctx) => some(ctx, 10, i => ({ id: `A${i}b${i}`, text: "The competitor must inspect the puzzle within 15 seconds of inspection starting. ".repeat(3), url: "https://example.test/" })),
  "wca.scrambleProgram": () => ({ current: { name: "TNoodle-WCA-1.2.3", information: "https://example.test/", download: "https://example.test/" }, allowed: ["TNoodle-WCA-1.2.3"] }),
  "wca.search": (_, ctx) => ({ people: some(ctx, 6, i => ({ wcaId: `2016ABCD0${i}`, name: name(i), countryIso2: "VN", countryName: "Vietnam", avatarUrl: null, profileUrl: "https://example.test/" })), competitions: some(ctx, 4, i => ({ id: `Comp${i}`, name: "Giải mở rộng Thành phố Hồ Chí Minh cuối năm 2026", city: "Hồ Chí Minh", countryIso2: "VN", startDate: ymd(3), endDate: ymd(4) })) }),
  "wca.recordDetail": () => ({ personId: "2016ABCD01", eventId: "333", kind: "single", value: 500, roundTypeId: "f", recordTag: "NR", competition: { id: "Comp1", name: "Giải mở rộng Thành phố Hồ Chí Minh cuối năm 2026", startDate: ymd(-20), endDate: ymd(-19), city: "Hồ Chí Minh", countryIso2: "VN", url: "https://example.test/" }, attempts: list(5, n => ({ n: n + 1, value: 500 + n, counts: n === 0, scramble: SCRAMBLE })), scrambleStatus: "exact", groups: [] }),
};

const ALWAYS = new Set(["cfopAccount.me", "cfopAccount.cloudState.get", "cfopAccount.background.get", "push.config", "chat.unreadCount", "notifications.unreadCount", "cfopAccount.googleConfigured", "cfopAccount.facebookConfigured", "cfopAccount.wca.loginStatus", "cfopAccount.wca.oauthStatus", "wca.countries"]);
export const unmocked = new Set<string>();

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");

export async function installMocks(context: BrowserContext, ctx: Ctx) {
  await context.route("**/api/**", async route => {
    const request = route.request();
    const url = new URL(request.url());
    if (!url.pathname.startsWith("/api/trpc/")) {
      if (/events$/.test(url.pathname)) return route.fulfill({ status: 204 });
      if (/image|avatar/i.test(url.pathname)) return route.fulfill({ contentType: "image/png", body: PNG });
      return route.fulfill({ status: 404, contentType: "application/json", body: "{}" });
    }
    const names = decodeURIComponent(url.pathname.replace("/api/trpc/", "")).split(",");
    let inputs: any = {};
    try { const raw = request.method() === "POST" ? request.postData() : url.searchParams.get("input"); inputs = raw ? JSON.parse(raw) : {}; } catch { /* thân nén gzip: bỏ qua đầu vào */ }
    const body = names.map((path, i) => {
      const input = (inputs[String(i)] ?? inputs)?.json;
      const fail = (code: string, httpStatus: number) => ({ error: { json: { message: code, code: -32603, data: { code, httpStatus } } } });
      if (ctx.vary === "not-found" && ["social.profile", "feed.post", "groups.get", "groupComps.get", "chat.thread", "competition.state", "wca.person", "wca.competitionInfo", "wca.liveCompetition", "wca.compare"].includes(path)) return fail("NOT_FOUND", 404);
      if (ctx.data === "error" && !ALWAYS.has(path)) return fail("INTERNAL_SERVER_ERROR", 500);
      if (request.method() === "POST" && path === "cfopAccount.cloudState.save") return { result: { data: { json: { revision: 1, updatedAt: "2026-12-29T00:00:00.000Z" } } } };
      const handler = (handlers as Record<string, ((a: unknown, c: Ctx) => unknown) | undefined>)[path];
      if (!handler) { if (request.method() !== "POST") unmocked.add(path); return { result: { data: { json: null } } }; }
      return { result: { data: superjson.serialize(handler(input, ctx)) } };
    });
    await route.fulfill({ contentType: "application/json", body: JSON.stringify(body) });
  });
  // Không gọi ra ngoài: ảnh, phông hay thống kê bên thứ ba đều chặn.
  await context.route(url => !["127.0.0.1", "localhost"].includes(url.hostname) && url.protocol.startsWith("http"), route => route.abort());
}
