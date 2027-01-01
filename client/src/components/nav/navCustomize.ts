/** Ghép lựa chọn của người dùng (lib/navCustom) vào các mục điều hướng. */
import { isPageOff, type SiteFeature } from "@shared/siteFeatures";
import { Globe } from "@/components/ui/Icon";
import type { NavCustom } from "@/lib/navCustom";
import type { NavStyle } from "@/lib/navLayout";
import {
  AWARDS, CATALOG, COACH, COMMUNITY, CUBES, DAILY, HISTORY, HOME, LEARN_TAB, MOSAIC, NAV_GROUPS,
  PHONE_TABS, PLAY, PODIUM, RANKINGS, RECAP, REVIEW, ROOMS, SOLVE, TIMER, VIDEO, WCA, section, singleGroup,
  type NavDestination, type NavGroup,
} from "./navDestinations";

const relabel = (destination: NavDestination, labelKey: string): NavDestination => ({ ...destination, labelKey });
/** Một mục cho cả ba tab của Giải WCA. */
const WCA_ALL: NavDestination = { ...WCA, labelKey: "nav.group.wca", icon: Globe, active: section("/wca") };

/** Mọi mục chọn được cho thanh dưới điện thoại; tên ngắn để vừa một ô. */
export const PHONE_TAB_CHOICES: readonly NavDestination[] = [
  HOME,
  TIMER,
  HISTORY,
  COMMUNITY,
  LEARN_TAB,
  SOLVE,
  REVIEW,
  relabel(CATALOG, "nav.tab.catalog"),
  relabel(COACH, "nav.tab.coach"),
  DAILY,
  relabel(ROOMS, "nav.tab.rooms"),
  RANKINGS,
  relabel(PODIUM, "nav.tab.podium"),
  relabel(AWARDS, "nav.tab.awards"),
  WCA_ALL,
  PLAY,
  relabel(VIDEO, "nav.tab.video"),
  CUBES,
  relabel(RECAP, "nav.tab.recap"),
  MOSAIC,
];

/** Trang đưa thẳng lên navbar máy tính được (vốn nằm trong một menu). */
export const PINNABLE_PAGES: readonly NavDestination[] = [
  SOLVE,
  REVIEW,
  CATALOG,
  COACH,
  HISTORY,
  CUBES,
  PLAY,
  VIDEO,
  DAILY,
  relabel(ROOMS, "nav.roomsMenu"),
  RANKINGS,
  PODIUM,
  AWARDS,
  WCA_ALL,
  RECAP,
  MOSAIC,
];

const byHref = (list: readonly NavDestination[], hrefs: readonly string[]) =>
  hrefs.flatMap(href => list.find(item => item.href === href) ?? []);

/** Trang đã là một mục bấm thẳng của kiểu thanh này (vd Kết quả ở "Cột bên trái"). */
export const onBarAlready = (navStyle: NavStyle, href: string) =>
  NAV_GROUPS[navStyle].some(group => group.items.length === 1 && group.items[0]?.href === href);

const NOTHING_OFF: ReadonlySet<SiteFeature> = new Set();

/** Bỏ trang thuộc tính năng đang tắt; menu không còn trang nào thì bỏ luôn menu. */
export function withoutOff<G extends { items: readonly NavDestination[]; sections?: NavGroup["sections"] }>(groups: readonly G[], off: ReadonlySet<SiteFeature>): G[] {
  if (off.size === 0) return [...groups];
  const keep = (items: readonly NavDestination[]) => items.filter(item => !isPageOff(item.href, off));
  return groups.flatMap(group => {
    const items = keep(group.items);
    if (items.length === 0) return [];
    const sections = group.sections?.map(part => ({ ...part, items: keep(part.items) })).filter(part => part.items.length > 0);
    return [{ ...group, items, ...(sections ? { sections } : {}) }];
  });
}

/** Các mục trên navbar máy tính, máy tính bảng: bỏ mục đã ẩn, nối thêm trang đã ghim. */
export function resolveNavGroups(navStyle: NavStyle, custom: NavCustom, off: ReadonlySet<SiteFeature> = NOTHING_OFF) {
  const groups = withoutOff(NAV_GROUPS[navStyle].filter(group => !custom.hidden.includes(group.id)), off);
  const pinned = byHref(PINNABLE_PAGES, custom.pinned).filter(page => !onBarAlready(navStyle, page.href) && !isPageOff(page.href, off));
  return {
    groups: [
      ...groups,
      ...pinned.map((page): NavGroup => ({
        ...singleGroup(`pin:${page.href}`, page),
        pinned: true,
        shortLabelKey: PHONE_TAB_CHOICES.find(choice => choice.href === page.href)?.labelKey,
      })),
    ],
    pinned,
  };
}

export function resolvePhoneTabs(navStyle: NavStyle, tabs: readonly string[] | null, off: ReadonlySet<SiteFeature> = NOTHING_OFF): readonly NavDestination[] {
  const open = (list: readonly NavDestination[]) => list.filter(item => !isPageOff(item.href, off));
  const chosen = tabs ? open(byHref(PHONE_TAB_CHOICES, tabs)) : [];
  return chosen.length ? chosen : open(PHONE_TABS[navStyle]);
}

/** Tab sáng: trùng đúng địa chỉ thắng tab phủ cả nhóm (đang ở Giải khối thì không sáng thêm Học). */
export const activeTabHref = (tabs: readonly NavDestination[], path: string) =>
  (tabs.find(tab => tab.href === path) ?? tabs.find(tab => tab.active(path)))?.href;
