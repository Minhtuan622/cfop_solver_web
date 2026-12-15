import type { ComponentType } from "react";
import {
  BookOpenCheck,
  Bug,
  Camera,
  Globe,
  Calendar3,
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
export const TIMER = dest("/timer", "nav.timer", exact("/timer"), Timer);
export const HISTORY = dest("/history", "nav.history", exact("/history"), History);
export const VIDEO = dest("/video", "nav.video", exact("/video"), Camera);
export const PLAY = dest("/play", "nav.play", exact("/play"), Play);
export const DAILY = dest("/daily", "nav.daily", exact("/daily"), Calendar3);
export const ROOMS = dest("/rooms", "nav.rooms", section("/rooms"), Swords);
export const RANKINGS = dest("/competition", "nav.rankings", section("/competition"), Trophy);
export const WCA = dest("/wca", "nav.wca", section("/wca"), Globe);
export const ABOUT = dest("/about", "nav.about", exact("/about"), Info);
export const DONATE = dest("/donate", "nav.donate", exact("/donate"), Heart);
export const REPORT_BUG = dest("/report-bug", "nav.reportBug", exact("/report-bug"), Bug);
export const PRIVACY = dest("/privacy", "nav.privacy", exact("/privacy"), ShieldCheck);
export const GUIDE = dest("/guide", "nav.guide", section("/guide"), BookOpenCheck);

/** Bốn tab luôn hiện ở thanh dưới trên điện thoại; Video và Rubik ảo nằm trong nhóm "Luyện tập" của sheet "Thêm". */
export const PRIMARY_TABS: readonly NavDestination[] = [HOME, LEARN, TIMER, HISTORY];

/** Các nhóm trong sheet "Thêm" (điện thoại) và trên thanh dọc (tablet). */
export const MORE_GROUPS: readonly { id: string; labelKey: string; items: readonly NavDestination[] }[] = [
  { id: "practice", labelKey: "nav.group.practice", items: [VIDEO, PLAY] },
  { id: "compete", labelKey: "nav.group.compete", items: [DAILY, ROOMS, RANKINGS] },
  { id: "wca", labelKey: "nav.group.wca", items: [WCA] },
  { id: "info", labelKey: "nav.info", items: [ABOUT, GUIDE, DONATE, REPORT_BUG, PRIVACY] },
];

/** Mọi đích đến, theo thứ tự trên thanh dọc của tablet. */
export const RAIL_DESTINATIONS: readonly NavDestination[] = [
  HOME,
  LEARN,
  TIMER,
  HISTORY,
  VIDEO,
  PLAY,
  DAILY,
  ROOMS,
  RANKINGS,
  WCA,
  GUIDE,
];

export function destinationActive(destination: NavDestination, path: string) {
  return destination.active(path);
}
