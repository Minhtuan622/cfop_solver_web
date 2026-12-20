export const COMMUNITY_TABS = ["feed", "explore", "friends", "groups", "messages", "saved"] as const;
export type CommunityTab = (typeof COMMUNITY_TABS)[number];

/** Đường dẫn của từng mục Cộng đồng; Bảng tin là /community. */
export function communityTabHref(tab: CommunityTab) {
  return tab === "feed" ? "/community" : `/community/${tab}`;
}

/**
 * Mục đang mở theo đường dẫn: /community là Bảng tin (chưa đăng nhập thì Khám phá), /community/explore là Khám phá…
 * Trả về null với đoạn đường dẫn không phải mục nào.
 */
export function communityTabFromPath(section: string | null, signedIn: boolean): CommunityTab | null {
  if (!section) return signedIn ? "feed" : "explore";
  return section !== "feed" && (COMMUNITY_TABS as readonly string[]).includes(section) ? (section as CommunityTab) : null;
}

/** Mục trong đường dẫn cũ /community?tab=…, để chuyển sang đường dẫn mới; Bảng tin thì không cần chuyển. */
export function legacyCommunityTab(search: string): CommunityTab | null {
  const asked = new URLSearchParams(search).get("tab");
  return asked && asked !== "feed" && (COMMUNITY_TABS as readonly string[]).includes(asked) ? (asked as CommunityTab) : null;
}
