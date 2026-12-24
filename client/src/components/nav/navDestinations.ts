import type { ComponentType } from "react";
import {
  BookOpenCheck,
  Bug,
  Camera,
  Globe,
  GraduationCap,
  Layers,
  Link2,
  Sparkles,
  Calendar3,
  Grid,
  Heart,
  Home,
  History,
  Info,
  Play,
  Puzzle,
  Swords,
  Timer,
  Trophy,
  ShieldCheck,
  ClipboardCheck,
  Mail,
  ScrollText,
  Trash2,
  Users,
  Bookmark,
  Compass,
  MessageCircle,
  Newspaper,
  SlidersHorizontal,
  UsersRound,
} from "@/components/ui/Icon";
import type { AccountNavItem } from "@/features/profile/lib/accountNavItems";

export const exact = (href: string) => (path: string) => path === href;
export const section = (href: string) => (path: string) =>
  path === href || path.startsWith(`${href}/`);

export type NavIcon = ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" }>;
export type NavDestination = AccountNavItem & { icon: NavIcon };

const dest = (href: string, labelKey: string, active: (path: string) => boolean, icon: NavIcon): NavDestination => ({
  href,
  labelKey,
  active,
  icon,
});

export const HOME = dest("/", "nav.home", exact("/"), Home);
export const LEARN = dest("/learn", "nav.learn", section("/learn"), Puzzle);
export const LEARN_PATH = dest("/learn", "learn.tabs.path", exact("/learn"), GraduationCap);
export const SOLVE = dest("/learn/solve", "learn.tabs.solve", exact("/learn/solve"), Puzzle);
export const REVIEW = dest("/learn/review", "learn.tabs.review", exact("/learn/review"), BookOpenCheck);
export const CATALOG = dest("/learn/catalog", "nav.catalog", exact("/learn/catalog"), Layers);
export const TIMER = dest("/timer", "nav.timer", exact("/timer"), Timer);
export const HISTORY = dest("/history", "nav.history", exact("/history"), History);
export const VIDEO = dest("/video", "nav.video", exact("/video"), Camera);
export const PLAY = dest("/play", "nav.play", exact("/play"), Play);
export const RECAP = dest("/recap", "nav.recap", exact("/recap"), Sparkles);
export const MOSAIC = dest("/mosaic", "nav.mosaic", exact("/mosaic"), Grid);
export const CHALLENGE = dest("/challenge", "nav.challenge", exact("/challenge"), Link2);
export const DAILY = dest("/daily", "nav.daily", exact("/daily"), Calendar3);
export const ROOMS = dest("/rooms", "nav.rooms", section("/rooms"), Swords);
export const RANKINGS = dest("/competition", "nav.rankings", section("/competition"), Trophy);
export const COMMUNITY = dest("/community", "nav.community", section("/community"), Users);
/** Các mục của trang Cộng đồng, mở từ menu Cộng đồng trên navbar (thay cho hàng tab trong trang). */
export const COMMUNITY_FEED = dest("/community", "community.tab.feed", exact("/community"), Newspaper);
export const COMMUNITY_EXPLORE = dest("/community/explore", "community.tab.explore", exact("/community/explore"), Compass);
export const COMMUNITY_FRIENDS = dest("/community/friends", "community.tab.friends", exact("/community/friends"), Users);
export const COMMUNITY_GROUPS = dest("/community/groups", "community.tab.groups", exact("/community/groups"), UsersRound);
export const COMMUNITY_MESSAGES = dest("/community/messages", "community.tab.messages", exact("/community/messages"), MessageCircle);
export const COMMUNITY_SAVED = dest("/community/saved", "community.tab.saved", exact("/community/saved"), Bookmark);
/** Không phải một mục: mở bảng tuỳ chỉnh bố cục bảng tin ngay trên trang Cộng đồng. */
export const COMMUNITY_LAYOUT_HREF = "/community?layout=1";
export const COMMUNITY_LAYOUT = dest(COMMUNITY_LAYOUT_HREF, "community.tab.layout", () => false, SlidersHorizontal);
export const COMMUNITY_SECTIONS: readonly NavDestination[] = [
  COMMUNITY_FEED,
  COMMUNITY_EXPLORE,
  COMMUNITY_FRIENDS,
  COMMUNITY_GROUPS,
  COMMUNITY_MESSAGES,
  COMMUNITY_SAVED,
  COMMUNITY_LAYOUT,
];
/** Ba mục của Giải WCA nằm thẳng trong menu, khỏi phải vào trang rồi mở Tùy chọn mới đổi được. */
const wcaTab = () => new URLSearchParams(window.location.search).get("tab") ?? "";
export const WCA = dest("/wca", "wca.tab.calendar", path => section("/wca")(path) && !wcaTab(), Calendar3);
export const WCA_RANKINGS = dest("/wca?tab=rankings", "wca.tab.rankings", path => path === "/wca" && wcaTab() === "rankings", Trophy);
export const WCA_RULES = dest("/wca?tab=community", "wca.tab.community", path => path === "/wca" && wcaTab() === "community", ScrollText);
export const ABOUT = dest("/about", "nav.about", exact("/about"), Info);
export const DONATE = dest("/donate", "nav.donate", exact("/donate"), Heart);
export const REPORT_BUG = dest("/report-bug", "nav.reportBug", exact("/report-bug"), Bug);
export const PRIVACY = dest("/privacy", "nav.privacy", exact("/privacy"), ShieldCheck);
export const CONTACT = dest("/contact", "nav.contact", exact("/contact"), Mail);
export const TERMS = dest("/terms", "nav.terms", exact("/terms"), ClipboardCheck);
export const LICENSES = dest("/licenses", "nav.licenses", exact("/licenses"), ScrollText);
export const DATA_DELETION = dest("/data-deletion", "nav.dataDeletion", exact("/data-deletion"), Trash2);
export const GUIDE = dest("/guide", "nav.guide", section("/guide"), BookOpenCheck);

/** Bốn tab luôn hiện ở thanh dưới trên điện thoại; các trang còn lại (cả Giải Rubik) nằm trong sheet "Thêm". */
export const PRIMARY_TABS: readonly NavDestination[] = [HOME, COMMUNITY, TIMER, HISTORY];

export type NavGroup = {
  id: string;
  labelKey: string;
  /** Tên đầy đủ của menu, đọc cho trình đọc màn hình. */
  menuLabelKey: string;
  icon: NavIcon;
  items: readonly NavDestination[];
  /** Nhóm sáng khi đang ở trang này dù không trùng mục nào (vd trang cá nhân hay trang nhóm trong Cộng đồng). */
  active?: (path: string) => boolean;
};

export function groupActive(group: NavGroup, path: string) {
  return group.active ? group.active(path) : group.items.some(item => item.active(path));
}

/**
 * Toàn bộ các trang, chia nhóm. Navbar (máy tính, máy tính bảng) và sheet "Thêm" (điện thoại) cùng đọc danh sách này,
 * nên không còn chỗ nào khác trong trang cần nút chuyển trang.
 */
export const NAV_GROUPS: readonly NavGroup[] = [
  { id: "learn", labelKey: "nav.learn", menuLabelKey: "learn.tabs.label", icon: Puzzle, items: [LEARN_PATH, SOLVE, REVIEW, CATALOG] },
  { id: "practice", labelKey: "nav.group.practice", menuLabelKey: "nav.group.practiceLabel", icon: Timer, items: [TIMER, HISTORY, RECAP, VIDEO, PLAY, MOSAIC] },
  { id: "compete", labelKey: "nav.group.compete", menuLabelKey: "nav.group.competeLabel", icon: Trophy, items: [DAILY, ROOMS, CHALLENGE, RANKINGS] },
  { id: "community", labelKey: "nav.community", menuLabelKey: "nav.community", icon: Users, items: COMMUNITY_SECTIONS, active: section("/community") },
  { id: "wca", labelKey: "nav.group.wca", menuLabelKey: "nav.group.wca", icon: Globe, items: [WCA, WCA_RANKINGS, WCA_RULES], active: section("/wca") },
  { id: "info", labelKey: "nav.info", menuLabelKey: "nav.infoLabel", icon: Info, items: [ABOUT, GUIDE, DONATE, REPORT_BUG, CONTACT, PRIVACY, TERMS, LICENSES, DATA_DELETION] },
];

/** Các nhóm trong sheet "Thêm" của điện thoại: mọi trang trừ bốn tab đã có ở thanh dưới. */
export const MORE_GROUPS: readonly NavGroup[] = NAV_GROUPS.map(group => ({
  ...group,
  items: group.items.filter(item => !PRIMARY_TABS.some(tab => tab.href === item.href)),
})).filter(group => group.items.length > 0);

export function destinationActive(destination: NavDestination, path: string) {
  return destination.active(path);
}
