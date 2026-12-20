import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";

const BASE = "http://127.0.0.1:3000";
const OUT = process.env.SHOT_OUT || "shots";
const MODE = process.env.SHOT_MODE || "after";
mkdirSync(OUT, { recursive: true });

const NO = { following: false, followPending: false, followsYou: false, friend: false, requestSent: false, requestReceived: false, blockedByMe: false, blockedByThem: false };
const p = (id, displayName, extra = {}) => ({ id, displayName, avatarUrl: null, wcaId: null, isPrivate: false, ...extra });
const me = { id: 1, isAdmin: true, email: "demo@example.test", displayName: "Nguyễn Minh Tuấn", bio: "CFOP speedcuber", avatarUrl: "", goalMs: null, wcaId: "2019NGUY01", createdAt: "2026-01-01T00:00:00.000Z", lastSignedIn: "2026-01-01T00:00:00.000Z" };
const CUBE_SVG = (() => {
  const colors = ["#e53935", "#fdd835", "#43a047", "#1e88e5", "#fb8c00", "#ffffff", "#43a047", "#e53935", "#fdd835"];
  const cells = colors.map((c, i) => `<rect x="${60 + (i % 3) * 170}" y="${60 + Math.floor(i / 3) * 170}" width="150" height="150" rx="18" fill="${c}"/>`).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600"><rect width="800" height="600" fill="#263238"/><g transform="translate(130,0) scale(1)"><rect x="40" y="40" width="530" height="530" rx="30" fill="#111"/>${cells}</g></svg>`;
  return "data:image/svg+xml;utf8," + encodeURIComponent(svg);
})();
const ago = minutes => new Date(Date.now() - minutes * 60_000).toISOString();
const post = (id, author, achievement, extra = {}) => ({ id, author, achievement, text: "", createdAt: ago(30), likeCount: 0, commentCount: 0, likedByMe: false, mine: false, ...extra });
const G = (id, name, memberCount, joinPolicy, description = "") => ({ id, name, description, joinPolicy, memberCount, createdAt: "2026-06-01T00:00:00.000Z" });
const friend = n => ({ ...NO, friend: true, following: true, followsYou: true, ...n });

const POSTS = [
  post(100, p(1, "Nguyễn Minh Tuấn"), { kind: "text" }, { text: "Tối nay @Trần Gia Huy với @Lê Bảo Ngọc vào phòng thi 3x3 OH với mình không? #3x3OH #CFOP", mentions: MODE === "after" ? [{ id: 2, name: "Trần Gia Huy" }, { id: 4, name: "Lê Bảo Ngọc" }] : [], createdAt: ago(5), mine: true, canEdit: true, canDelete: true, canPin: true }),
  ...(MODE === "after" ? [post(110, p(4, "Lê Bảo Ngọc"), { kind: "share", postId: 101 }, { text: "Huy giỏi quá, tuần sau mình cũng phải sub 10 #3x3OH", createdAt: ago(3), likeCount: 2 })] : []),
  post(101, p(2, "Trần Gia Huy", { wcaId: "2018TRAN05" }), { kind: "pb", record: "single", eventId: "333", valueMs: 8730 }, { saved: MODE === "after", text: "Cuối cùng cũng sub 9! #3x3OH", createdAt: ago(55), likeCount: 12, commentCount: 2, likedByMe: true, canShare: true, images: [{ id: 1, url: CUBE_SVG, width: 800, height: 600 }, { id: 2, url: CUBE_SVG, width: 800, height: 600 }, { id: 3, url: CUBE_SVG, width: 800, height: 600 }] }),
  post(102, p(4, "Lê Bảo Ngọc"), { kind: "competition", roomName: "CLB Rubik Thủ Đức", eventId: "333oh", format: "ao5", rank: 1, players: 8, scoreMs: 17420 }, { createdAt: ago(180), likeCount: 5 }),
  post(103, p(5, "Phạm Quốc Anh", { wcaId: "2021PHAM02" }), { kind: "streak", days: 30 }, { createdAt: ago(60 * 26), likeCount: 3, commentCount: 1 }),
];

for (const item of POSTS) if (item.achievement.kind === "share") item.shared = POSTS.find(other => other.id === item.achievement.postId) ?? null;

const RPT = (id, targetType, reason, details, author, text, minutes, extra = {}) => ({
  id, reporterId: 20 + id, targetType, targetId: 400 + id, reason, details, status: "open", resolution: "", createdAt: ago(minutes), resolvedAt: null,
  reporter: p(20 + id, ["Trần Gia Huy", "Lê Bảo Ngọc", "Phạm Quốc Anh", "Võ Thanh Tâm"][id % 4]),
  target: { author, text, hiddenAt: null, postId: 100, gone: false }, ...extra,
});
const SPAMMER = { ...p(50, "Shop Rubik Giá Sỉ"), lockedAt: null };
const ADMIN_DATA = {
  "admin.openCount": () => ({ count: MODE === "after" ? 7 : 5 }),
  "admin.reports": input => input.status === "resolved"
    ? [
      RPT(7, "message", "harassment", "", { ...p(53, "Ngô Đức Long"), lockedAt: null }, "Nói thật bạn chơi dở lắm", 60 * 2, { status: "actioned", resolution: "hide", target: { author: { ...p(53, "Ngô Đức Long"), lockedAt: null }, text: "Nói thật bạn chơi dở lắm", hiddenAt: ago(60), postId: null, chatGroup: "CLB Rubik Sài Gòn", conversationId: 8, gone: false } }),
      RPT(4, "post", "inappropriate", "", { ...p(51, "Hoàng Văn Nam"), lockedAt: null }, "Bài này có nội dung không phù hợp", 60 * 30, { status: "actioned", resolution: "hide", target: { author: { ...p(51, "Hoàng Văn Nam"), lockedAt: null }, text: "Bài này có nội dung không phù hợp", hiddenAt: ago(60 * 29), postId: 104, gone: false } })]
    : [
      ...(MODE === "after" ? [
        RPT(8, "post", "spam", "", SPAMMER, "Sale cube 50% hôm nay thôi, ib ngay kẻo hết", 6, { autoHidden: true, target: { author: SPAMMER, text: "Sale cube 50% hôm nay thôi, ib ngay kẻo hết", hiddenAt: ago(5), postId: 105, gone: false } }),
        RPT(9, "message", "inappropriate", "Gửi ảnh linh tinh trong nhóm", { ...p(53, "Ngô Đức Long"), lockedAt: null }, "", 9, { target: { author: { ...p(53, "Ngô Đức Long"), lockedAt: null }, text: "", imageUrl: CUBE_SVG, recalledAt: ago(7), hiddenAt: null, postId: null, chatGroup: "CLB Rubik Sài Gòn", conversationId: 8, gone: false } }),
      ] : []),
      ...(MODE === "after" ? [RPT(5, "message", "harassment", "Nhắn chửi mình trong nhóm", { ...p(53, "Ngô Đức Long"), lockedAt: null }, "Chơi chậm vậy mà cũng vào nhóm, out đi cho đỡ chật", 4, { target: { author: { ...p(53, "Ngô Đức Long"), lockedAt: null }, text: "Chơi chậm vậy mà cũng vào nhóm, out đi cho đỡ chật", hiddenAt: null, postId: null, chatGroup: "CLB Rubik Sài Gòn", conversationId: 8, gone: false } }),
        RPT(6, "message", "spam", "", SPAMMER, "Bán cube giá sỉ, ib mình nha", 30, { target: { author: SPAMMER, text: "Bán cube giá sỉ, ib mình nha", hiddenAt: null, postId: null, chatGroup: null, conversationId: 15, gone: false } })] : []),
      RPT(1, "comment", "spam", "Comment quảng cáo ở bài nào cũng có", SPAMMER, "Inbox mình bán cube giá sỉ, freeship toàn quốc nha mọi người", 12),
      RPT(2, "account", "impersonation", "Giả tên Feliks", { ...p(52, "Feliks Zemdegs VN"), lockedAt: null }, "", 60 * 3),
      RPT(3, "post", "harassment", "", { ...p(53, "Ngô Đức Long"), lockedAt: null }, "Chơi chậm vậy mà cũng đăng, nghỉ đi", 60 * 9),
    ],
  "admin.lockedAccounts": () => [
    { ...p(60, "Bán Acc Game Uy Tín"), email: "banacc@example.test", lockedAt: ago(60 * 48), lockReason: "Spam quảng cáo nhiều lần" },
    { ...p(61, "test123"), email: "test123@example.test", lockedAt: ago(60 * 24 * 6), lockReason: "" },
  ],
};
const RX = {
  103: { reactions: { like: 0, haha: 0, wow: 1 }, myReaction: "wow" },
  105: { reactions: { like: 0, haha: 1, wow: 0 }, myReaction: null },
  107: { reactions: { like: 1, haha: 1, wow: 0 }, myReaction: "like" },
  203: { reactions: { like: 4, haha: 0, wow: 0 }, myReaction: "like" },
  205: { reactions: { like: 2, haha: 3, wow: 0 }, myReaction: null },
};
const DATA = {
  ...ADMIN_DATA,
  "cfopAccount.me": () => me,
  "social.overview": () => ({
    friends: [
      { ...p(2, "Trần Gia Huy", { wcaId: "2018TRAN05" }), relation: friend() },
      { ...p(4, "Lê Bảo Ngọc"), relation: friend() },
      { ...p(5, "Phạm Quốc Anh", { wcaId: "2021PHAM02" }), relation: friend() },
      { ...p(12, "Đặng Hoàng Phúc", { wcaId: "2023DANG02" }), relation: friend() },
      { ...p(7, "Vũ Thảo Vy"), relation: friend() },
    ],
    following: [
      { ...p(2, "Trần Gia Huy", { wcaId: "2018TRAN05" }), relation: friend() },
      { ...p(6, "Đỗ Minh Khang", { wcaId: "2016DOMI01" }), relation: { ...NO, following: true } },
    ],
    followers: [
      { ...p(2, "Trần Gia Huy", { wcaId: "2018TRAN05" }), relation: friend() },
      { ...p(7, "Vũ Thảo Vy"), relation: { ...NO, followsYou: true } },
    ],
    incomingFriendRequests: [{ ...p(8, "Hoàng Nhật Nam", { wcaId: "2022HOAN03" }), relation: { ...NO, requestReceived: true }, mutualFriends: 2 }],
    outgoingFriendRequests: [{ ...p(9, "Ngô Khánh Linh", { isPrivate: true }), relation: { ...NO, requestSent: true } }],
    followRequests: [{ ...p(10, "Bùi Đức Thịnh"), relation: { ...NO } }],
  }),
  "social.profile": input => input.accountId === 3
    ? { ...p(3, "Ngô Khánh Linh", { isPrivate: true }), self: false, limited: true, relation: NO, canMessage: false }
    : { ...p(2, "Trần Gia Huy", { wcaId: "2018TRAN05" }), self: false, limited: false, relation: friend(), canMessage: true, bio: "Sub-10 3x3, đang tập 3x3 OH", province: "ho-chi-minh", createdAt: "2026-03-01T00:00:00.000Z", counts: { followers: 128, following: 64, friends: 41 }, mutual: { friendCount: 6, friends: [p(4, "Lê Bảo Ngọc"), p(5, "Phạm Quốc Anh"), p(7, "Vũ Thảo Vy")], groupCount: 2, groups: [{ id: 1, name: "CLB Rubik Sài Gòn" }] } },
  "social.suggestions": () => [
    { ...p(12, "Đặng Hoàng Phúc", { wcaId: "2023DANG02" }), relation: NO, mutualFriends: 2, reasons: [{ kind: "competition", competitionId: "MasterCubeHCMC2026", name: "Master Cube HCMC 2026", count: 3 }] },
    { ...p(13, "Trịnh Mai Anh"), relation: NO, mutualFriends: 0, reasons: [{ kind: "competition", competitionId: "MasterCubeHCMC2026", name: "Master Cube HCMC 2026", count: 1 }] },
    { ...p(14, "Lý Thành Đạt"), relation: NO, mutualFriends: 1, reasons: [{ kind: "group", groupId: 1, name: "CLB Rubik Sài Gòn", count: 1 }] },
    { ...p(15, "Cao Minh Châu", { wcaId: "2024CAOM01" }), relation: NO, mutualFriends: 0, reasons: [{ kind: "province", province: "ho-chi-minh" }] },
  ],
  "social.privacy": () => ({ province: "ho-chi-minh", isPrivate: false, messagePolicy: "friends", activityVisibility: "everyone", autoPostAchievements: true }),
  "feed.home": () => ({ posts: POSTS, nextCursor: null }),
  "feed.explore": () => ({ posts: POSTS.slice(1), nextCursor: null }),
  "feed.saved": () => ({ posts: POSTS.filter(post => post.saved), nextCursor: null }),
  "feed.tag": () => ({ posts: POSTS.slice(0, 2), nextCursor: null }),
  "feed.post": input => POSTS.find(post => post.id === input.postId) ?? POSTS[1],
  "feed.save": input => ({ saved: input.saved }),
  "feed.hide": input => ({ hidden: input.hidden }),
  "feed.trendingTags": () => ({ tags: [
    { tag: "3x3oh", posts: 48 }, { tag: "cfop", posts: 31 }, { tag: "sub10", posts: 22 }, { tag: "f2l", posts: 17 },
    { tag: "mastercube2026", posts: 12 }, { tag: "4x4", posts: 9 }, { tag: "bld", posts: 6 },
  ] }),
  "feed.tagSuggest": () => ({ tags: [{ tag: "3x3oh", posts: 48 }, { tag: "3x3", posts: 20 }, { tag: "3x3bld", posts: 4 }] }),
  "feed.account": () => ({ posts: [
    { ...POSTS[1], pinned: MODE === "after" },
    post(105, p(2, "Trần Gia Huy", { wcaId: "2018TRAN05" }), { kind: "text" }, { text: "Hôm nay tập F2L không nhìn, chậm mà chắc.", createdAt: ago(60 * 5), likeCount: 4 }),
    post(106, p(2, "Trần Gia Huy", { wcaId: "2018TRAN05" }), { kind: "streak", days: 14 }, { createdAt: ago(60 * 30), likeCount: 2 }),
  ], nextCursor: null }),
  "feed.comments": () => ({ comments: [
    { id: 1, postId: 101, parentId: null, content: "Ghê vậy, sub 9 luôn rồi", createdAt: ago(40), author: p(4, "Lê Bảo Ngọc"), mine: false, canDelete: false, mentions: [], likeCount: 3, likedByMe: true },
    { id: 2, postId: 101, parentId: null, content: "Chúc mừng nha, cuối tuần qua CLB tập chung không?", createdAt: ago(12), author: me, mine: true, canDelete: true, mentions: [], likeCount: 1, likedByMe: false },
    ...(MODE === "after" ? [
      { id: 3, postId: 101, parentId: 1, content: "@Lê Bảo Ngọc may mắn thôi, lần này cross đẹp quá", createdAt: ago(30), author: p(2, "Trần Gia Huy", { wcaId: "2018TRAN05" }), mine: false, canDelete: false, mentions: [{ id: 4, name: "Lê Bảo Ngọc" }], likeCount: 2, likedByMe: false },
      { id: 4, postId: 101, parentId: 2, content: "@Nguyễn Minh Tuấn đi chứ, chủ nhật 8h nha", createdAt: ago(5), author: p(2, "Trần Gia Huy", { wcaId: "2018TRAN05" }), mine: false, canDelete: false, mentions: [{ id: 1, name: "Nguyễn Minh Tuấn" }], likeCount: 0, likedByMe: false },
    ] : []),
  ], nextCursor: null }),
  "feed.pin": input => ({ pinned: input.pinned }),
  "feed.search": () => ({ posts: [POSTS[1], POSTS[3]], nextCursor: null }),
  "groups.events": () => MODE !== "after" ? [] : [
    { id: 1, title: "Tập 3x3 OH tối thứ Bảy", place: "Nhà văn hoá Thanh niên, quận 1", startsAt: new Date(Date.now() + 2 * 86400000).toISOString(), goingCount: 9, going: true, creator: { id: 5, displayName: "Phạm Quốc Anh" }, canDelete: false, canEdit: false },
    { id: 2, title: "Thi thử ao5 trước Master Cube", place: "Phòng thi online", startsAt: new Date(Date.now() + 6 * 86400000).toISOString(), goingCount: 4, going: false, creator: { id: 1, displayName: "Nguyễn Minh Tuấn" }, canDelete: true, canEdit: true },
  ],
  "feed.likeComment": input => ({ liked: input.liked, likeCount: 4 }),
  "social.blocked": () => [p(11, "Tài khoản spam")],
  "friends.leaderboard": input => ({ eventId: input.eventId ?? "333", type: input.type ?? "single", friendCount: 4, rows: [
    { rank: 1, person: p(5, "Phạm Quốc Anh", { wcaId: "2021PHAM02" }), valueMs: 7840, isMe: false },
    { rank: 2, person: p(2, "Trần Gia Huy", { wcaId: "2018TRAN05" }), valueMs: 9120, isMe: false },
    { rank: 3, person: me, valueMs: 11530, isMe: true },
    { rank: 4, person: p(4, "Lê Bảo Ngọc"), valueMs: 14260, isMe: false },
  ] }),
  "friends.invites": () => [
    { id: 31, createdAt: ago(8), room: { code: "QX7K2P", name: "Tập 3x3 tối thứ Năm", eventId: "333", format: "ao5", status: "waiting" }, from: p(2, "Trần Gia Huy", { wcaId: "2018TRAN05" }) },
  ],
  "groups.mine": () => [
    { ...G(1, "CLB Rubik Sài Gòn", 48, "open", "Câu lạc bộ giao lưu cuối tuần ở quận 3."), role: "member" },
    { ...G(2, "Hội tập 3x3 OH", 12, "invite", ""), role: "owner" },
  ],
  "groups.search": () => [
    G(1, "CLB Rubik Sài Gòn", 48, "open"),
    G(3, "Cubers Thủ Đức", 31, "open"),
    G(4, "Nhóm tập Megaminx", 9, "open"),
    G(5, "Đội tuyển Bách Khoa", 22, "invite"),
  ],
  "groups.invites": () => [
    { id: 41, createdAt: ago(20), group: G(6, "Blind cubing Việt Nam", 17, "invite"), from: p(4, "Lê Bảo Ngọc") },
  ],
  "groups.get": input => input.groupId === 2
    ? { ...G(2, "Hội tập 3x3 OH", 12, "invite", "Tập 3x3 OH mỗi tối thứ Ba, ai muốn vào thì nhắn mình."), myRole: "owner", canRead: true, invited: false }
    : { ...G(1, "CLB Rubik Sài Gòn", 48, "open", "Câu lạc bộ giao lưu cuối tuần ở quận 3. Ai cũng vào được, nhớ đọc nội quy nha."), myRole: "member", canRead: true, invited: false },
  "groups.members": input => [
    { person: input.groupId === 2 ? me : p(5, "Phạm Quốc Anh", { wcaId: "2021PHAM02" }), role: "owner", joinedAt: ago(9000) },
    { person: p(2, "Trần Gia Huy", { wcaId: "2018TRAN05" }), role: "admin", joinedAt: ago(8000) },
    { person: input.groupId === 2 ? p(5, "Phạm Quốc Anh", { wcaId: "2021PHAM02" }) : me, role: "member", joinedAt: ago(5000) },
    { person: p(4, "Lê Bảo Ngọc"), role: "member", joinedAt: ago(3000) },
    { person: p(7, "Vũ Thảo Vy"), role: "member", joinedAt: ago(1000) },
  ],
  "groups.leaderboard": input => ({ eventId: input.eventId ?? "333", type: input.type ?? "single", memberCount: 5, rows: [
    { rank: 1, person: p(5, "Phạm Quốc Anh", { wcaId: "2021PHAM02" }), valueMs: 7840, isMe: false },
    { rank: 2, person: p(2, "Trần Gia Huy", { wcaId: "2018TRAN05" }), valueMs: 9120, isMe: false },
    { rank: 3, person: me, valueMs: 11530, isMe: true },
  ] }),
  "feed.group": () => ({ posts: [
    post(201, p(2, "Trần Gia Huy", { wcaId: "2018TRAN05" }), { kind: "text" }, { text: "Chủ nhật này CLB tập ở nhà văn hoá quận 3 từ 8h sáng nha mọi người.", createdAt: ago(40), likeCount: 9, commentCount: 3, canDelete: false }),
    post(202, p(5, "Phạm Quốc Anh", { wcaId: "2021PHAM02" }), { kind: "pb", record: "average", eventId: "333", valueMs: 9410 }, { createdAt: ago(300), likeCount: 14, commentCount: 2 }),
  ], nextCursor: null }),
  "chat.unreadCount": () => MODE === "after" ? 1 : 2,
  "chat.conversations": () => [
    { id: 7, kind: "direct", groupId: null, groupName: null, person: p(2, "Trần Gia Huy", { wcaId: "2018TRAN05" }), online: MODE === "after", lastMessage: { content: "", hasImage: true, recalled: false, createdAt: ago(3), mine: false }, unread: 2 },
    { id: 8, kind: "group", groupId: 1, groupName: "CLB Rubik Sài Gòn", person: null, lastMessage: { content: "Chủ nhật này tập ở Nhà văn hoá Thanh niên", createdAt: ago(42), mine: false }, unread: 5, muted: true, mutedUntil: null },
    { id: 9, kind: "direct", groupId: null, groupName: null, person: p(4, "Lê Bảo Ngọc"), lastMessage: { content: "", recalled: true, hasImage: false, createdAt: ago(60 * 5), mine: true }, unread: 0 },
    { id: 10, kind: "direct", groupId: null, groupName: null, person: p(5, "Phạm Quốc Anh", { wcaId: "2021PHAM02" }), online: MODE === "after", lastMessage: { content: "Gửi bạn alg PLL Na nè 👌", createdAt: ago(60 * 30), mine: false }, unread: 0 },
  ],
  "chat.group": () => ({ conversationId: 8 }),
  "chat.search": input => {
    const q = String(input.query || "").toLowerCase();
    const anh = p(5, "Phạm Quốc Anh", { wcaId: "2021PHAM02" });
    const all = [
      { id: 210, author: me, content: "Ok luôn. @Lê Bảo Ngọc nhớ mang timer nha", createdAt: ago(6), mine: true },
      { id: 203, author: anh, content: "8h sáng, nhớ mang timer với mat", createdAt: ago(117), mine: false },
      { id: 150, author: p(4, "Lê Bảo Ngọc"), content: "Ai có timer Gan dư cho mình mượn với", createdAt: ago(60 * 24 * 3), mine: false },
    ];
    return { results: all.filter(r => r.content.toLowerCase().includes(q)) };
  },
  "chat.seenBy": () => ({ people: [p(2, "Trần Gia Huy", { wcaId: "2018TRAN05" }), p(4, "Lê Bảo Ngọc")] }),
  "chat.mute": () => ({ muted: true, mutedUntil: null }),
  "chat.mentionCandidates": input => ({ people: [p(4, "Lê Bảo Ngọc"), p(14, "Lý Thành Đạt"), p(7, "Vũ Thảo Vy"), p(53, "Ngô Đức Long")].filter(person => !input.query || person.displayName.toLowerCase().includes(String(input.query).toLowerCase()) || "ng".startsWith(String(input.query).toLowerCase())) }),
  "chat.thread": input => {
    const anh = p(5, "Phạm Quốc Anh", { wcaId: "2021PHAM02" });
    const pins = MODE !== "after" ? {} : input.conversationId === 8
      ? { canPin: true, pins: [
        { id: 203, author: anh, content: "8h sáng, nhớ mang timer với mat", hasImage: false, pinnedAt: ago(30) },
        { id: 201, author: anh, content: "Chủ nhật này CLB tập ở Nhà văn hoá Thanh niên nha mọi người", hasImage: false, pinnedAt: ago(100) },
      ] }
      : { canPin: true, pins: [{ id: 105, author: me, content: "Mình tạo phòng rồi, mã QX7K2P", hasImage: false, pinnedAt: ago(10) }] };
    return input.conversationId === 8
      ? { id: 8, kind: "group", person: null, group: { id: 1, name: "CLB Rubik Sài Gòn", memberCount: 42 }, canSend: true, reads: [210, 210, 207], muted: true, mutedUntil: null, lastRead: 210, ...pins }
      : { id: 7, kind: "direct", person: { ...p(2, "Trần Gia Huy", { wcaId: "2018TRAN05" }), canSend: true }, online: MODE === "after", group: null, canSend: true, reads: [105], muted: false, mutedUntil: null, ...pins };
  },
  "chat.messages": input => {
    const m = (id, author, content, minutes, hidden = false, extra = {}) => ({ id, author, content: hidden || extra.recalled ? "" : content, hidden, recalled: false, image: null, createdAt: ago(minutes), mine: author.id === 1, mentions: [], mentionsMe: false, pinned: MODE === "after" && [203, 201, 105].includes(id), edited: false, canEdit: author.id === 1 && minutes < 15, reactions: { like: 0, haha: 0, wow: 0 }, myReaction: null, ...(MODE === "after" ? RX[id] ?? {} : {}), ...extra });
    const long = p(53, "Ngô Đức Long");
    const huy = p(2, "Trần Gia Huy", { wcaId: "2018TRAN05" });
    const ngoc = p(4, "Lê Bảo Ngọc");
    const anh = p(5, "Phạm Quốc Anh", { wcaId: "2021PHAM02" });
    const rows = input.conversationId === 8 ? [
      m(201, anh, "Chủ nhật này CLB tập ở Nhà văn hoá Thanh niên nha mọi người", 120),
      m(202, ngoc, "Mấy giờ vậy anh?", 118),
      m(203, anh, "8h sáng, nhớ mang timer với mat", 117),
      m(204, me, "Mình đi, có ai thi thử 3x3 OH không", 90),
      m(205, huy, "Có mình 🙋", 88),
      m(206, ngoc, "Mình nữa", 60),
      ...(MODE === "after" && input.hiddenDemo !== false ? [m(208, long, "Chơi chậm vậy mà cũng vào nhóm", 50, true)] : []),
      m(207, me, "Vậy chủ nhật gặp nha", 45),
      ...(MODE === "after" ? [
        m(209, huy, "@Nguyễn Minh Tuấn chủ nhật mang giúp mình cây GAN 12 nha, mình muốn thử", 10, false, { mentions: [{ id: 1, name: "Nguyễn Minh Tuấn" }], mentionsMe: true }),
        m(210, me, "Ok luôn. @Lê Bảo Ngọc nhớ mang timer nha", 6, false, { mentions: [{ id: 4, name: "Lê Bảo Ngọc" }] }),
      ] : [
        m(209, huy, "@Nguyễn Minh Tuấn chủ nhật mang giúp mình cây GAN 12 nha, mình muốn thử", 10),
        m(210, me, "Ok luôn. @Lê Bảo Ngọc nhớ mang timer nha", 6),
      ]),
    ] : [
      m(101, huy, "Ê Tuấn, sub 9 rồi nè 😆", 60 * 3),
      m(102, me, "Ghê vậy, scramble nào vậy?", 60 * 3 - 2),
      m(103, huy, "Scramble thứ 3 trong phòng tối qua, cross 4 bước thôi", 60 * 3 - 3),
      m(104, me, "Tối nay vào phòng thi 3x3 OH với mình không?", 20, false, MODE === "after" ? { recalled: true } : {}),
      m(105, me, "Mình tạo phòng rồi, mã QX7K2P", 12),
      m(106, huy, "Ok tối nay 9h vào phòng nhé", 4),
      m(108, huy, "Xem lịch giải ở https://www.worldcubeassociation.org/competitions nha", 2, false, MODE === "after" ? { edited: true } : {}),
      m(107, huy, "Cube mới mua nè, đẹp không", 3, false, { image: { url: CUBE_SVG, width: 800, height: 600 } }),
    ];
    const RP = MODE === "after" ? {
      106: { id: 105, unavailable: false, author: me, content: "Mình tạo phòng rồi, mã QX7K2P", hasImage: false },
      102: { id: 101, unavailable: false, author: huy, content: "Ê Tuấn, sub 9 rồi nè 😆", hasImage: false },
      206: { id: 204, unavailable: false, author: me, content: "Mình đi, có ai thi thử 3x3 OH không", hasImage: false },
      207: { id: 203, unavailable: false, author: anh, content: "8h sáng, nhớ mang timer với mat", hasImage: false },
      205: { id: 199, unavailable: true },
    } : {};
    for (const r of rows) r.replyTo = RP[r.id] ?? null;
    return { messages: rows.reverse(), nextCursor: null };
  },
  "feed.top": () => ({ posts: [POSTS.find(x => x.id === 101), POSTS.find(x => x.id === 102), POSTS.find(x => x.id === 103), POSTS.find(x => x.id === 100)].filter(Boolean) }),
  "feed.share": () => ({ id: 120 }),
  "feed.reactors": input => {
    const all = [
      { ...p(4, "Lê Bảo Ngọc"), reaction: "like" }, { ...p(5, "Phạm Quốc Anh", { wcaId: "2021PHAM02" }), reaction: "haha" },
      { ...p(7, "Vũ Thảo Vy"), reaction: "like" }, { ...p(12, "Đặng Hoàng Phúc", { wcaId: "2023DANG02" }), reaction: "wow" },
      { ...p(6, "Đỗ Minh Khang", { wcaId: "2016DOMI01" }), reaction: "like" }, { ...p(8, "Hoàng Nhật Nam"), reaction: "like" },
    ];
    return { people: input.reaction ? all.filter(x => x.reaction === input.reaction) : all, nextCursor: null };
  },
  "groups.eventGoing": () => ({ total: 9, people: [p(5, "Phạm Quốc Anh", { wcaId: "2021PHAM02" }), me, p(2, "Trần Gia Huy", { wcaId: "2018TRAN05" }), p(4, "Lê Bảo Ngọc"), p(7, "Vũ Thảo Vy")] }),
  "feed.mentionCandidates": () => ({ people: [p(2, "Trần Gia Huy", { wcaId: "2018TRAN05" }), p(9, "Trần Mỹ Linh")] }),
  "wca.person": () => ({ wcaId: "2018TRAN05", name: "Trần Gia Huy", personalRecords: [{ eventId: "333", singleCentiseconds: 873, averageCentiseconds: 1046, singleRanks: { world: 2140, continental: 612, country: 14 }, averageRanks: { world: 2875, continental: 801, country: 19 } }] }),
  "notifications.unreadCount": () => 4,
  "notifications.markRead": () => ({ success: true }),
  "notifications.settings": () => ({ disabled: ["like"] }),
  "notifications.list": () => {
    const n = (id, kind, actor, minutes, extra = {}) => ({ id, kind, count: 1, snippet: "", updatedAt: Date.now() - minutes * 60_000, read: false, actor, ref: { postGroupId: null, groupId: null, groupName: null, roomCode: null, conversationId: null, ...extra.ref }, ...extra });
    const huy = p(2, "Trần Gia Huy", { wcaId: "2018TRAN05" });
    const ngoc = p(4, "Lê Bảo Ngọc");
    const anh = p(5, "Phạm Quốc Anh", { wcaId: "2021PHAM02" });
    return [
      ...(MODE === "after" ? [
        n(12, "event_reminder", anh, 1, { snippet: "Tập 3x3 OH tối thứ Bảy · Nhà văn hoá Thanh niên, quận 1", ref: { groupId: 1, groupName: "CLB Rubik Sài Gòn" } }),
        n(11, "group_event", anh, 2, { snippet: "Tập 3x3 OH tối thứ Bảy · Nhà văn hoá Thanh niên, quận 1", ref: { groupId: 1, groupName: "CLB Rubik Sài Gòn" } }),
        n(13, "post_mention", huy, 3, { snippet: "@Nguyễn Minh Tuấn chủ nhật đi giải không?", ref: { postId: 101 } }),
      ] : []),
      ...(MODE === "after" ? [n(10, "chat_mention", huy, 1, { snippet: "@Nguyễn Minh Tuấn chủ nhật mang giúp mình cây GAN 12 nha", ref: { conversationId: 8, groupName: "CLB Rubik Sài Gòn", groupId: 1 } })] : []),
      ...(MODE === "after" ? [n(9, "report_done", { id: 0, displayName: "", avatarUrl: "" }, 1, { ref: { report: { targetType: "comment", resolution: "hide" } } })] : []),
      n(1, "message", huy, 3, { snippet: "Ok tối nay 9h vào phòng nhé", ref: { conversationId: 7 } }),
      n(2, "room_invite", ngoc, 12, { ref: { roomCode: "QX7K2P" } }),
      n(3, "comment", anh, 40, { snippet: "Ghê vậy, sub 9 luôn rồi", ref: { postGroupId: null } }),
      n(4, "like", ngoc, 55, { count: 6 }),
      n(5, "friend_request", p(6, "Võ Thanh Tâm"), 60 * 3, { read: true }),
      n(6, "group_invite", anh, 60 * 20, { read: true, ref: { groupId: 1, groupName: "CLB Rubik Sài Gòn" } }),
      n(7, "follow", p(7, "Đỗ Minh Khang"), 60 * 30, { read: true }),
    ];
  },
  "competition.listMine": () => [
    { room: { code: "MB4T9C", name: "Phòng của Tuấn", eventId: "333", format: "ao5", status: "waiting" }, joinedAt: ago(30) },
  ],
};

async function realOne(name, input, method, headers) {
  const url = `${BASE}/api/trpc/${name}?batch=1` + (method === "GET" ? `&input=${encodeURIComponent(JSON.stringify({ 0: input }))}` : "");
  const res = await fetch(url, { method, headers: { "content-type": "application/json", cookie: headers.cookie ?? "" }, body: method === "GET" ? undefined : JSON.stringify({ 0: input }) });
  try { return (await res.json())[0]; } catch { return { error: { json: { message: "x", code: -32603, data: { code: "INTERNAL_SERVER_ERROR", httpStatus: 500 } } } }; }
}

const SSE = [
  "retry: 3000", "",
  "event: ready", "data: {}", "",
    `event: typing`, `data: ${JSON.stringify({ type: "typing", conversationId: 8, at: Date.now(), actor: { id: 2, name: "Trần Gia Huy" } })}`, "",
  `event: typing`, `data: ${JSON.stringify({ type: "typing", conversationId: 8, at: Date.now(), actor: { id: 4, name: "Lê Bảo Ngọc" } })}`, "", "",
].join("\n");

async function mock(page) {
  await page.route("**/api/chat/events", route => route.fulfill({ status: 200, contentType: "text/event-stream", body: SSE }));
  await page.route("**/api/trpc/**", async route => {
    const req = route.request();
    const url = new URL(req.url());
    const names = url.pathname.replace(/^.*\/api\/trpc\//, "").split(",");
    const inputs = req.method() === "GET" ? JSON.parse(url.searchParams.get("input") || "{}") : JSON.parse(req.postData() || "{}");
    const out = [];
    for (const [i, name] of names.entries()) {
      const input = inputs[i]?.json ?? inputs[i];
      if (["chat.typing", "chat.react", "chat.pin", "chat.forward", "chat.edit"].includes(name)) out.push({ result: { data: { json: { success: true } } } });
      else if (DATA[name]) out.push({ result: { data: { json: DATA[name](input ?? {}) } } });
      else out.push(await realOne(name, inputs[i], req.method(), req.headers()));
    }
    await route.fulfill({ contentType: "application/json", body: JSON.stringify(out) });
  });
}

let LONELY = false;
const origHome = DATA["feed.home"], origOverview = DATA["social.overview"], origExplore = DATA["feed.explore"];
const groupPost = post(120, p(5, "Phạm Quốc Anh", { wcaId: "2021PHAM02" }), { kind: "text" }, { text: "Thứ Bảy này nhóm tập F2L ở Thảo Cầm Viên nhé, ai rảnh ghé chơi #f2l", createdAt: ago(12), likeCount: 4, commentCount: 1, group: { id: 1, name: "CLB Rubik Sài Gòn" } });
DATA["feed.home"] = input => LONELY
  ? { posts: [], nextCursor: null }
  : (MODE === "after" ? { posts: [groupPost, ...origHome(input).posts.slice(0, 2)], nextCursor: null } : origHome(input));
DATA["social.overview"] = input => LONELY ? { ...origOverview(input), friends: [], following: [], followers: [], incomingFriendRequests: [] } : origOverview(input);
DATA["feed.explore"] = input => ({ posts: [...origExplore(input).posts, post(130, p(12, "Đặng Hoàng Phúc", { wcaId: "2023DANG02" }), { kind: "pb", record: "average", eventId: "333", valueMs: 10420 }, { text: "Ao5 đầu tiên sub 11 🎉", createdAt: ago(240), likeCount: 7 })], nextCursor: null });
const browser = await chromium.launch();
async function shot(file, path, { phone = false, before, draft } = {}) {
  const ctx = await browser.newContext(phone
    ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }
    : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await ctx.addInitScript(() => localStorage.setItem("cfop-language", "vi"));
  if (draft) await ctx.addInitScript(value => localStorage.setItem("cfop-feed-draft:1:home", value), JSON.stringify({ text: "Chủ nhật này ai đi giao lưu ở Nhà văn hoá Thanh niên không? Mình mang theo mấy con 3x3 mới", mentions: [] }));
  const page = await ctx.newPage();
  await mock(page);
  await page.goto(`${BASE}${path}`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(3500);
  if (before) await before(page);
  await page.screenshot({ path: `${OUT}/${MODE}-${file}`, fullPage: false });
  console.log(`✓ ${MODE}-${file}`);
  await ctx.close();
}
const openMore = async page => {
  await page.getByRole("navigation", { name: "Điều hướng chính" }).getByRole("button", { name: "Thêm" }).tap();
  await page.waitForTimeout(1200);
};
const openComments = async page => {
  await page.getByRole("button", { name: /^Bình luận/ }).nth(1).tap().catch(() => {});
  await page.waitForTimeout(1500);
  await page.getByText("Ghê vậy, sub 9 luôn rồi").scrollIntoViewIfNeeded().catch(() => {});
  await page.evaluate(() => window.scrollBy(0, 200));
  await page.waitForTimeout(500);
};
const openInvite = async page => {
  await page.getByRole("button", { name: "Mời bạn bè vào phòng thi đấu" }).first().tap().catch(() => {});
  await page.waitForTimeout(1500);
  await page.getByText("Lê Bảo Ngọc").last().tap().catch(() => {});
  await page.waitForTimeout(400);
};
const tapTab = name => async page => {
  await page.getByRole("tab", { name }).tap().catch(() => {});
  await page.waitForTimeout(1500);
};
const openCreate = async page => {
  await page.getByRole("button", { name: "Tạo nhóm" }).first().tap().catch(() => {});
  await page.waitForTimeout(1200);
  await page.getByLabel("Tên nhóm").fill("CLB Rubik Gò Vấp").catch(() => {});
  await page.waitForTimeout(300);
};
const openMemberMenu = async page => {
  await page.getByRole("tab", { name: "Thành viên" }).tap().catch(() => {});
  await page.waitForTimeout(1500);
  await page.getByRole("button", { name: "Tuỳ chọn cho Trần Gia Huy" }).tap().catch(() => {});
  await page.waitForTimeout(800);
};
const privacyTab = async page => {
  await page.getByRole("tab", { name: "Riêng tư" }).click().catch(() => {});
  await page.waitForTimeout(1000);
  await page.getByText("Ai thấy hoạt động của bạn").first().scrollIntoViewIfNeeded().catch(() => {});
  await page.waitForTimeout(500);
};

const bellButton = page => page.getByRole("button", { name: /^Thông báo|^Thông báo WCA/ }).filter({ visible: true }).first();
const openBell = async page => {
  await bellButton(page).click().catch(() => {});
  await page.waitForTimeout(1500);
};
const openBellSettings = async page => {
  await openBell(page);
  await page.getByRole("menuitem", { name: "Cài đặt thông báo" }).click().catch(() => {});
  await page.waitForTimeout(1500);
};

const openSheet = async page => {
  await page.getByRole("navigation", { name: "Điều hướng chính" }).getByRole("button", { name: /^Thêm/ }).tap().catch(() => {});
  await page.waitForTimeout(1500);
};
const openSheetSettings = async page => {
  await openSheet(page);
  await page.getByRole("dialog").getByRole("button", { name: "Cài đặt thông báo" }).tap().catch(() => {});
  await page.waitForTimeout(1500);
};

const toSuggestions = async page => {
  await page.getByText("Gợi ý kết bạn").first().scrollIntoViewIfNeeded().catch(() => {});
  await page.evaluate(() => window.scrollBy(0, -80));
  await page.waitForTimeout(600);
};
const openAccountMenu = async page => {
  await page.getByRole("button", { name: "Tài khoản và tuỳ chọn" }).filter({ visible: true }).first().click();
  await page.waitForTimeout(800);
};
const openLock = async page => {
  await page.getByRole("button", { name: "Khoá tài khoản" }).first().tap();
  await page.waitForTimeout(800);
};
const lockedTab = async page => {
  await page.getByRole("tab", { name: "Tài khoản bị khoá" }).tap();
  await page.waitForTimeout(800);
};
const resolvedTab = async page => {
  await page.getByRole("tab", { name: "Đã xử lý" }).click();
  await page.waitForTimeout(800);
};
const tapMessage = async page => {
  await page.getByText("Có mình 🙋").tap();
  await page.waitForTimeout(600);
};
const openMessageMenu = async page => {
  await tapMessage(page);
  await page.locator("#chat-message-205-menu").tap().catch(() => page.getByRole("button", { name: "Tuỳ chọn tin nhắn" }).nth(1).tap());
  await page.waitForTimeout(800);
};
const openReport = async page => {
  await openMessageMenu(page);
  await page.getByRole("menuitem", { name: "Báo cáo" }).tap();
  await page.waitForTimeout(1000);
};
const hoverMessage = async page => {
  await page.getByText("Ok tối nay 9h vào phòng nhé").hover();
  await page.waitForTimeout(600);
};
const tapMine = async page => {
  await page.getByText("Mình tạo phòng rồi, mã QX7K2P").tap();
  await page.waitForTimeout(600);
  const buttons = page.getByRole("button", { name: "Tuỳ chọn tin nhắn" });
  const count = await buttons.count();
  for (let i = 0; i < count; i++) {
    const shown = await buttons.nth(i).evaluate(el => {
      for (let node = el; node; node = node.parentElement) if (getComputedStyle(node).opacity === "0") return false;
      return true;
    });
    if (shown) { await buttons.nth(i).tap().catch(() => {}); break; }
  }
  await page.waitForTimeout(800);
};
const toTop = async page => {
  await page.getByText("Phạm Quốc Anh").first().scrollIntoViewIfNeeded().catch(() => {});
  await page.waitForTimeout(300);
};
const openMenuOf = text => async page => {
  const bubble = page.locator("[data-chat-message] p").filter({ hasText: text }).first();
  await bubble.hover().catch(() => {});
  await bubble.tap().catch(() => {});
  await page.waitForTimeout(600);
  const buttons = page.getByRole("button", { name: "Tuỳ chọn tin nhắn" });
  const count = await buttons.count();
  for (let i = count - 1; i >= 0; i--) {
    const shown = await buttons.nth(i).evaluate(el => {
      for (let node = el; node; node = node.parentElement) if (getComputedStyle(node).opacity === "0") return false;
      return true;
    });
    if (shown) { await buttons.nth(i).click().catch(() => {}); break; }
  }
  await page.waitForTimeout(900);
};
const openBellMenu = async page => {
  await page.getByRole("button", { name: "Thông báo cuộc trò chuyện" }).filter({ visible: true }).first().click().catch(() => {});
  await page.waitForTimeout(900);
};
const typeMention = async page => {
  const box = page.locator("textarea").filter({ visible: true }).last();
  await box.click().catch(() => {});
  await box.pressSequentially("Chủ nhật ai đi nữa không @ng", { delay: 30 }).catch(() => {});
  await page.waitForTimeout(1800);
};
const openPostMenu = async page => {
  await page.getByRole("button", { name: /Tuỳ chọn cho bài/ }).filter({ visible: true }).nth(1).click().catch(() => {});
  await page.waitForTimeout(900);
};
const openShare = async page => {
  await openPostMenu(page);
  await page.getByRole("menuitem", { name: "Gửi qua tin nhắn" }).click().catch(() => {});
  await page.waitForTimeout(1500);
};
const typeSearch = async page => {
  const box = page.getByRole("searchbox", { name: "Tìm bài viết" }).first();
  await box.click().catch(() => {});
  await box.pressSequentially("sub 9", { delay: 40 }).catch(() => {});
  await page.waitForTimeout(1800);
};
const openEventDialog = async page => {
  await page.getByRole("button", { name: "Hẹn buổi tập" }).first().click().catch(() => {});
  await page.waitForTimeout(1000);
};
const openViewer = async page => {
  await page.getByRole("button", { name: /Xem ảnh 1 của/ }).first().click().catch(() => {});
  await page.waitForTimeout(800);
  await page.getByRole("button", { name: "Ảnh sau" }).click().catch(() => {});
  await page.waitForTimeout(900);
};
const openRepost = async page => {
  await page.getByRole("button", { name: /Tuỳ chọn cho bài.*Trần Gia Huy/ }).filter({ visible: true }).first().click().catch(() => {});
  await page.waitForTimeout(700);
  await page.getByRole("menuitem", { name: "Chia sẻ lên trang của bạn" }).click().catch(() => {});
  await page.waitForTimeout(700);
  await page.locator("textarea").filter({ visible: true }).last().pressSequentially("Huy giỏi quá #3x3OH", { delay: 30 }).catch(() => {});
  await page.waitForTimeout(800);
};
const openCommunityMenu = async page => {
  await page.getByRole("navigation", { name: "Điều hướng chính" }).getByRole("button", { name: "Cộng đồng" }).first().click().catch(() => {});
  await page.waitForTimeout(900);
};
const openCommunitySheet = async page => {
  await page.getByRole("navigation", { name: "Điều hướng chính" }).getByRole("link", { name: /^Cộng đồng/ }).first().tap().catch(() => {});
  await page.waitForTimeout(1200);
};
const openComposer = async page => {
  await page.getByRole("textbox", { name: /viết bài|Viết bài|bài đăng|Nội dung/i }).first().click().catch(() => {});
  await page.locator("textarea").filter({ visible: true }).first().click().catch(() => {});
  await page.waitForTimeout(900);
};
async function wide(file, path, width) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1 });
  await ctx.addInitScript(() => localStorage.setItem("cfop-language", "vi"));
  const page = await ctx.newPage();
  await mock(page);
  await page.goto(`${BASE}${path}`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(3500);
  await page.screenshot({ path: `${OUT}/${MODE}-${file}`, fullPage: false });
  console.log(`✓ ${MODE}-${file}`);
  await ctx.close();
}
const custom = layout => async ctx => ctx.addInitScript(value => localStorage.setItem("cfop-community-layout:1", value), JSON.stringify(layout));
async function shotWith(file, path, setup, { phone = false, before } = {}) {
  const ctx = await browser.newContext(phone
    ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }
    : { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  await ctx.addInitScript(() => localStorage.setItem("cfop-language", "vi"));
  if (setup) await setup(ctx);
  const page = await ctx.newPage();
  await mock(page);
  await page.goto(`${BASE}${path}`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(3500);
  if (before) await before(page);
  await page.screenshot({ path: `${OUT}/${MODE}-${file}`, fullPage: false });
  console.log(`✓ ${MODE}-${file}`);
  await ctx.close();
}
const scrollMain = px => async page => { await page.mouse.move(700, 500); await page.mouse.wheel(0, px); await page.waitForTimeout(1200); };
DATA["daily.scramble"] = () => ({ dateKey: "2026-12-20", scramble: "R2 U' F2 D B2 U2 L2 D' R2 U F' L U2 B' R' D2 F U' L' F' R" });
DATA["daily.today"] = () => ({ dateKey: "2026-12-20", weekStart: "2026-12-14", events: [{ eventId: "333", mine: null }] });
DATA["daily.me"] = () => ({ streak: 4, bestStreak: 9, totalDays: 23, recent: [] });
DATA["wca.recentRecords"] = () => [
  { id: "r1", tag: "WR", type: "single", eventId: "333oh", attemptResult: 589, personName: "Max Park", wcaId: "2012PARK03", countryIso2: "US", competitionId: null, competitionName: "Pacific Open", enteredAt: null },
  { id: "r2", tag: "AsR", type: "average", eventId: "333", attemptResult: 471, personName: "Yiheng Wang", wcaId: "2019WANY36", countryIso2: "CN", competitionId: null, competitionName: "Shanghai Winter", enteredAt: null },
  { id: "r3", tag: "NR", type: "single", eventId: "222", attemptResult: 98, personName: "Nguyễn Văn An", wcaId: null, countryIso2: "VN", competitionId: null, competitionName: "Hanoi Open", enteredAt: null },
];
DATA["wca.competitions"] = () => [
  { id: "MasterCubeHCMC2027", name: "Master Cube HCMC 2027", startDate: "2027-01-16", endDate: "2027-01-17", countryName: "Vietnam", countryIso2: "VN", cityName: "Hồ Chí Minh", venueName: null, status: "approved", website: null, wcaUrl: "", eventIds: ["333"] },
  { id: "HanoiNewYear2027", name: "Hanoi New Year 2027", startDate: "2027-02-06", endDate: "2027-02-06", countryName: "Vietnam", countryIso2: "VN", cityName: "Hà Nội", venueName: null, status: "approved", website: null, wcaUrl: "", eventIds: ["333"] },
];
const seedSolves = ctx => ctx.addInitScript(() => {
  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;
  const times = [11870, 10420, 12950, 9870, 11210, 13400, 10980, 12100, 11650, 10230, 12780, 11040, 14010, 10760];
  const entries = times.map((ms, i) => ({ id: `s${i}`, createdAt: now - (i % 5) * day - i * 60000, elapsedMs: ms, inspectionMs: 0, input: "R U R'", inputKind: "scramble", moves: 0, penalty: "none", solution: "", note: "", tags: [], eventId: "333" }));
  for (let i = 0; i < 6; i++) entries.push({ id: `p${i}`, createdAt: now - 9 * day - i * 60000, elapsedMs: 12000, inspectionMs: 0, input: "R U R'", inputKind: "scramble", moves: 0, penalty: "none", solution: "", note: "", tags: [], eventId: "333" });
  localStorage.setItem("cfop-solve-history-v1", JSON.stringify(entries));
});
LONELY = true;
await shotWith("desk-lonely.png", "/community", seedSolves);
await shotWith("desk-lonely-scroll.png", "/community", seedSolves, { before: scrollMain(900) });
await shotWith("phone-lonely.png", "/community", seedSolves, { phone: true });
await shotWith("phone-lonely-2.png", "/community", seedSolves, { phone: true, before: async page => { await page.evaluate(() => window.scrollBy(0, 760)); await page.waitForTimeout(800); } });
await shotWith("phone-lonely-3.png", "/community", seedSolves, { phone: true, before: async page => { await page.evaluate(() => window.scrollBy(0, 1500)); await page.waitForTimeout(800); } });
LONELY = false;
await shotWith("desk-feed.png", "/community", seedSolves);
await browser.close();
