/**
 * Các tính năng của web mà quản trị viên quyền cao nhất bật tắt được. Mặc định đều bật:
 * chỉ tính năng đã bị tắt mới có tác dụng, nên thêm mục mới vào đây không làm mất gì.
 */
export const SITE_FEATURES = ["signup", "community", "chat", "rooms", "daily", "podium", "awards"] as const;
export type SiteFeature = (typeof SITE_FEATURES)[number];

/** Thủ tục tRPC thuộc tính năng nào. Tên kết thúc bằng "." là cả router. */
const PROCEDURES: Record<SiteFeature, readonly string[]> = {
  signup: ["cfopAccount.register"],
  community: ["feed.", "groups.", "groupComps.", "social.follow", "social.sendFriendRequest", "daily.talk", "daily.talkSend"],
  chat: ["chat."],
  rooms: ["competition.", "friends.invite", "friends.invites", "friends.dismissInvite"],
  daily: ["daily."],
  podium: ["podium."],
  awards: ["awards."],
};

/** Vẫn chạy khi tính năng tắt: bảng xếp hạng, lịch sử trận của mình, và việc quản trị đề cử. */
const ALWAYS_ON = new Set([
  "competition.leaderboard",
  "competition.playerHistory",
  "competition.history",
  "awards.addNominee",
  "awards.removeNominee",
]);

/** Có thủ tục thuộc hai tính năng (bàn luận Thử thách ngày): tắt một trong hai là chặn. */
export function featuresOfProcedure(path: string): SiteFeature[] {
  if (ALWAYS_ON.has(path)) return [];
  return SITE_FEATURES.filter(feature => PROCEDURES[feature].some(rule => (rule.endsWith(".") ? path.startsWith(rule) : path === rule)));
}

const under = (path: string, base: string) => path === base || path.startsWith(`${base}/`);

/** Trang thuộc tính năng nào. Tin nhắn nằm dưới /community nên xét trước. */
export function featureOfPage(href: string): SiteFeature | null {
  const path = href.split(/[?#]/)[0]!;
  if (under(path, "/community/chat") || under(path, "/community/messages")) return "chat";
  if (under(path, "/community")) return "community";
  if (under(path, "/rooms")) return "rooms";
  if (under(path, "/daily")) return "daily";
  if (under(path, "/podium")) return "podium";
  if (under(path, "/awards")) return "awards";
  return null;
}

export const isPageOff = (href: string, off: ReadonlySet<SiteFeature>) => {
  const feature = featureOfPage(href);
  return feature !== null && off.has(feature);
};
