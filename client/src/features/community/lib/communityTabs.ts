export const COMMUNITY_TABS = ["feed", "explore", "friends", "groups", "messages", "saved"] as const;
export type CommunityTab = (typeof COMMUNITY_TABS)[number];

/** Tab mở sẵn: lấy từ ?tab= nếu hợp lệ, không thì Bảng tin khi đã đăng nhập và Khám phá khi chưa. */
export function initialCommunityTab(search: string, signedIn: boolean): CommunityTab {
  const asked = new URLSearchParams(search).get("tab");
  if ((COMMUNITY_TABS as readonly string[]).includes(asked ?? "")) return asked as CommunityTab;
  return signedIn ? "feed" : "explore";
}
