import type { ComponentType } from "react";
import {
  BookOpenCheck,
  Globe,
  GraduationCap,
  Calendar3,
  Heart,
  History,
  Info,
  Medal,
  Play,
  Puzzle,
  Swords,
  Timer,
  Trophy,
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

export const SOLVE = dest("/", "nav.solve", exact("/"), Puzzle);
export const TIMER = dest("/timer", "nav.timer", exact("/timer"), Timer);
export const HISTORY = dest("/history", "nav.history", exact("/history"), History);
export const STUDY = dest("/study", "nav.study", exact("/study"), GraduationCap);
export const PLAY = dest("/play", "nav.play", exact("/play"), Play);
export const DAILY = dest("/daily", "nav.daily", exact("/daily"), Calendar3);
export const ROOMS = dest("/rooms", "nav.rooms", section("/rooms"), Swords);
export const RANKINGS = dest("/competition", "nav.rankings", section("/competition"), Trophy);
export const WCA = dest("/wca", "nav.wca", section("/wca"), Globe);
export const RECORDS = dest("/records", "nav.records", exact("/records"), Medal);
export const ABOUT = dest("/about", "nav.about", exact("/about"), Info);
export const DONATE = dest("/donate", "nav.donate", exact("/donate"), Heart);
export const GUIDE = dest("/guide", "nav.guide", exact("/guide"), BookOpenCheck);

/** Bốn tab luôn hiện ở thanh dưới trên điện thoại. */
export const PRIMARY_TABS: readonly NavDestination[] = [SOLVE, TIMER, HISTORY, STUDY];

/** Các nhóm trong sheet "Thêm" (điện thoại) và trên thanh dọc (tablet). */
export const MORE_GROUPS: readonly { id: string; labelKey: string; items: readonly NavDestination[] }[] = [
  { id: "practice", labelKey: "nav.group.practice", items: [PLAY] },
  { id: "compete", labelKey: "nav.group.compete", items: [DAILY, ROOMS, RANKINGS] },
  { id: "wca", labelKey: "nav.group.wca", items: [WCA, RECORDS] },
  { id: "info", labelKey: "nav.info", items: [ABOUT, GUIDE, DONATE] },
];

/** Mọi đích đến, theo thứ tự trên thanh dọc của tablet. */
export const RAIL_DESTINATIONS: readonly NavDestination[] = [
  SOLVE,
  TIMER,
  HISTORY,
  STUDY,
  PLAY,
  DAILY,
  ROOMS,
  RANKINGS,
  WCA,
  RECORDS,
  GUIDE,
];

export function destinationActive(destination: NavDestination, path: string) {
  return destination.active(path);
}
