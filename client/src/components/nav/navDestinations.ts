import { isNativeApp } from "@/lib/nativeApp";
import type { ComponentType } from "react";
import {
  BookOpenCheck,
  BoxIcon,
  Bug,
  Camera,
  Globe,
  GraduationCap,
  Layers,
  Medal,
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
  Target,
  UsersRound,
} from "@/components/ui/Icon";
import type { AccountNavItem } from "@/features/profile/lib/accountNavItems";
import type { NavStyle } from "@/lib/navLayout";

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
export const COACH = dest("/coach", "nav.coach", exact("/coach"), Target);
export const HISTORY = dest("/history", "nav.history", exact("/history"), History);
export const CUBES = dest("/cubes", "nav.cubes", exact("/cubes"), BoxIcon);
export const VIDEO = dest("/video", "nav.video", exact("/video"), Camera);
export const PLAY = dest("/play", "nav.play", exact("/play"), Play);
export const AWARDS = dest("/awards", "nav.awards", exact("/awards"), Medal);
export const PODIUM = dest("/podium", "nav.podium", exact("/podium"), Target);
export const RECAP = dest("/recap", "nav.recap", exact("/recap"), Sparkles);
export const MOSAIC = dest("/mosaic", "nav.mosaic", exact("/mosaic"), Grid);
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

/** Tên ngắn hoặc rõ hơn của một đích khi nằm trong menu của một kiểu navbar. */
const relabel = (destination: NavDestination, labelKey: string): NavDestination => ({ ...destination, labelKey });
export const LEARN_TAB = dest("/learn", "nav.group.learnShort", section("/learn"), GraduationCap);
const ROOMS_IN_MENU = relabel(ROOMS, "nav.roomsMenu");

export type NavSection = { labelKey: string; items: readonly NavDestination[] };

export type NavGroup = {
  id: string;
  labelKey: string;
  /** Tên đầy đủ của menu, đọc cho trình đọc màn hình. */
  menuLabelKey: string;
  icon: NavIcon;
  items: readonly NavDestination[];
  /** Chia menu thành các cột có tiêu đề; `items` là gộp của các phần này. */
  sections?: readonly NavSection[];
  /** Nhóm sáng khi đang ở trang này dù không trùng mục nào (vd trang cá nhân hay trang nhóm trong Cộng đồng). */
  active?: (path: string) => boolean;
  /** Mục nổi bật nhất của thanh. */
  highlight?: boolean;
  /** Trang người dùng tự ghim: màn chưa đủ rộng thì thanh ngang chỉ hiện biểu tượng. */
  pinned?: boolean;
  /** Tên ngắn của trang đã ghim, cho cột dọc hẹp. */
  shortLabelKey?: string;
};

export function groupActive(group: NavGroup, path: string) {
  return group.active ? group.active(path) : group.items.some(item => item.active(path));
}

const sectioned = (
  group: Pick<NavGroup, "id" | "labelKey" | "menuLabelKey" | "icon">,
  sections: readonly NavSection[]
): NavGroup => ({ ...group, sections, items: sections.flatMap(part => part.items) });

export const singleGroup = (id: string, destination: NavDestination): NavGroup => ({
  id,
  labelKey: destination.labelKey,
  menuLabelKey: destination.labelKey,
  icon: destination.icon,
  items: [destination],
});

const LEARN_ITEMS = [LEARN_PATH, SOLVE, REVIEW, CATALOG];
const CONTEST_ITEMS = [DAILY, ROOMS_IN_MENU, RANKINGS, PODIUM, AWARDS];
const WCA_ITEMS = [WCA, WCA_RANKINGS, WCA_RULES];
const FUN_ITEMS = [RECAP, MOSAIC];

const learnGroup = (labelKey: string): NavGroup => ({ id: "learn", labelKey, menuLabelKey: "learn.tabs.label", icon: GraduationCap, items: LEARN_ITEMS });
const communityGroup: NavGroup = { id: "community", labelKey: "nav.community", menuLabelKey: "nav.community", icon: Users, items: COMMUNITY_SECTIONS, active: section("/community") };
const funGroup: NavGroup = { id: "fun", labelKey: "nav.group.fun", menuLabelKey: "nav.group.funLabel", icon: Sparkles, items: FUN_ITEMS };
const contestWithWca = sectioned(
  { id: "compete", labelKey: "nav.group.contest", menuLabelKey: "nav.group.competeLabel", icon: Trophy },
  [
    { labelKey: "nav.section.site", items: CONTEST_ITEMS },
    { labelKey: "nav.group.wca", items: WCA_ITEMS },
  ]
);

/**
 * Các mục trên navbar (máy tính, máy tính bảng) theo từng kiểu. Trang chủ là logo (hoặc mục đầu của cột bên);
 * các trang thông tin nằm trong menu tài khoản.
 */
export const NAV_GROUPS: Record<NavStyle, readonly NavGroup[]> = {
  classic: [
    singleGroup("timer", TIMER),
    learnGroup("nav.learn"),
    { id: "practice", labelKey: "nav.group.practice", menuLabelKey: "nav.group.practiceLabel", icon: Timer, items: [COACH, HISTORY, CUBES, VIDEO, PLAY] },
    contestWithWca,
    communityGroup,
    funGroup,
  ],
  center: [
    learnGroup("nav.group.learnShort"),
    contestWithWca,
    { ...singleGroup("timer", TIMER), highlight: true },
    communityGroup,
    sectioned({ id: "other", labelKey: "nav.group.other", menuLabelKey: "nav.group.otherLabel", icon: Sparkles }, [
      { labelKey: "nav.group.tools", items: [COACH, HISTORY, CUBES, PLAY, VIDEO] },
      { labelKey: "nav.group.fun", items: FUN_ITEMS },
    ]),
  ],
  side: [
    singleGroup("timer", TIMER),
    singleGroup("history", HISTORY),
    learnGroup("nav.group.learnShort"),
    { id: "compete", labelKey: "nav.group.contest", menuLabelKey: "nav.group.competeLabel", icon: Trophy, items: CONTEST_ITEMS },
    communityGroup,
    { id: "wca", labelKey: "nav.group.wca", menuLabelKey: "nav.group.wca", icon: Globe, items: WCA_ITEMS, active: section("/wca") },
    { id: "tools", labelKey: "nav.group.tools", menuLabelKey: "nav.group.toolsLabel", icon: SlidersHorizontal, items: [COACH, CUBES, PLAY, VIDEO] },
    funGroup,
  ],
};

/** Các trang thông tin: menu tài khoản (máy tính) và cuối sheet "Thêm" (điện thoại). */
// App trên cửa hàng không được mời chuyển tiền ngoài hệ thống thanh toán của cửa hàng, nên bỏ mục Ủng hộ.
export const INFO_ITEMS: readonly NavDestination[] = [ABOUT, GUIDE, ...(isNativeApp() ? [] : [DONATE]), REPORT_BUG, CONTACT, PRIVACY, TERMS, LICENSES, DATA_DELETION];

/** Các tab luôn hiện ở thanh dưới trên điện thoại (cộng thêm nút "Thêm"). */
export const PHONE_TABS: Record<NavStyle, readonly NavDestination[]> = {
  classic: [HOME, COMMUNITY, TIMER, HISTORY],
  center: [HOME, LEARN_TAB, TIMER, COMMUNITY],
  side: [HOME, COMMUNITY, TIMER, HISTORY],
};

export type PhoneGroup = { id: string; labelKey: string; icon: NavIcon; items: readonly NavDestination[] };

const phoneGroup = (id: string, labelKey: string, icon: NavIcon, items: readonly NavDestination[]): PhoneGroup => ({ id, labelKey, icon, items });
const PHONE_LEARN = phoneGroup("learn", "nav.learn", GraduationCap, LEARN_ITEMS);
const PHONE_FUN = phoneGroup("fun", "nav.group.fun", Sparkles, FUN_ITEMS);
const PHONE_WCA = phoneGroup("wca", "nav.group.wca", Globe, WCA_ITEMS);
// Điện thoại luôn một cột nên không có mục tuỳ chỉnh bố cục; Bảng tin đã là tab.
const PHONE_COMMUNITY = phoneGroup("community", "nav.community", Users, COMMUNITY_SECTIONS.filter(item => item !== COMMUNITY_FEED && item !== COMMUNITY_LAYOUT));

/** Các nhóm trang trong sheet "Thêm": mọi trang chưa có ở thanh dưới. */
export const PHONE_GROUPS: Record<NavStyle, readonly PhoneGroup[]> = {
  classic: [PHONE_LEARN, phoneGroup("play", "nav.group.practice", Timer, [COACH, CUBES, VIDEO, PLAY, ...CONTEST_ITEMS]), PHONE_FUN, PHONE_WCA, PHONE_COMMUNITY],
  center: [
    PHONE_LEARN,
    phoneGroup("compete", "nav.group.contest", Trophy, CONTEST_ITEMS),
    phoneGroup("tools", "nav.group.tools", SlidersHorizontal, [COACH, HISTORY, CUBES, PLAY, VIDEO]),
    PHONE_FUN,
    PHONE_WCA,
    PHONE_COMMUNITY,
  ],
  side: [
    PHONE_LEARN,
    phoneGroup("compete", "nav.group.contest", Trophy, CONTEST_ITEMS),
    PHONE_COMMUNITY,
    PHONE_WCA,
    phoneGroup("tools", "nav.group.tools", SlidersHorizontal, [COACH, CUBES, PLAY, VIDEO]),
    PHONE_FUN,
  ],
};

export function destinationActive(destination: NavDestination, path: string) {
  return destination.active(path);
}
