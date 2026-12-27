import { HISTORY_ACTIVITY_HREF } from "@/features/history/lib/activityRoute";
import { CASE_TREND_HREF } from "@/features/timer/lib/caseTrendRoute";
import { KEYHOLE_EXERCISE_HREF, PSEUDO_EXERCISE_HREF } from "@/features/learn/lib/keyholeRoute";
import { BarChart3, BookOpenCheck, PersonCircle, Settings, ShieldCheck, Swords, Trophy } from "@/components/ui/Icon";
import {
  ABOUT, AWARDS, CATALOG, COACH, COMMUNITY_FEED, COMMUNITY_EXPLORE, COMMUNITY_FRIENDS,
  COMMUNITY_GROUPS, COMMUNITY_LAYOUT, COMMUNITY_MESSAGES, COMMUNITY_SAVED, CUBES,
  DAILY, GUIDE, HISTORY, HOME, INFO_ITEMS, LEARN_PATH, MOSAIC, PLAY, PODIUM, RANKINGS,
  RECAP, REVIEW, ROOMS, SOLVE, TIMER, VIDEO, WCA, WCA_RANKINGS, WCA_RULES,
  type NavDestination,
} from "./navDestinations";
import { SETTINGS_GROUPS } from "@/features/settings/lib/settingsGroups";
import { PROFILE_COMPETITIONS_HREF } from "@/features/profile/lib/profileViews";

export type FinderEntry = NavDestination & {
  /** Search aliases in both languages; the production dictionary only loads the current locale. */
  keywords?: string;
  /** Searchable route text for distinct features that share a parent URL. */
  searchHrefText?: string;
  access?: "account" | "admin" | "wide";
};
export type FinderGroup = { id: string; labelKey: string; entries: readonly FinderEntry[] };
const alias = (item: NavDestination, keywords: string, access?: FinderEntry["access"]): FinderEntry => ({ ...item, keywords, access });

const target = (href: string, labelKey: string, icon: NavDestination["icon"], keywords = "", access?: FinderEntry["access"]): FinderEntry => ({
  href, labelKey, icon, keywords, access, active: path => path === href,
});

export const FEATURE_FINDER_GROUPS: readonly FinderGroup[] = [
  {
    id: "learn", labelKey: "nav.group.learnShort", entries: [
      alias(LEARN_PATH, "lo trinh hoc learn beginner guide tutorial"),
      alias(SOLVE, "giai rubik khoi solver scramble CFOP solution"),
      alias(REVIEW, "on tap practice review flashcard OLL PLL SRS"),
      alias(CATALOG, "thu vien cong thuc algorithm library F2L OLL PLL"),
      target(KEYHOLE_EXERCISE_HREF, "learn.keyhole.title", BookOpenCheck, "keyhole f2l bai tap slot trong muon slot advanced"),
      { ...target(PSEUDO_EXERCISE_HREF, "learn.pseudo.title", BookOpenCheck, "pseudo f2l pseudoslot hai slot multislot advanced"), searchHrefText: "example=pseudo" },
      ...([
        ["lastlayer", "study.laneLastLayer", "ZBLL 1LLL tang cuoi last layer"],
        ["bld", "study.laneBld", "blindfold bit mat 3-style"],
        ["cfop", "study.laneCfop", "CFOP F2L OLL PLL"],
        ["2x2", "study.laneTwoByTwo", "2x2 CLL PBL EG"],
        ["pyraminx", "study.lanePyraminx", "pyraminx LL L4E"],
        ["skewb", "study.laneSkewb", "skewb Sarah"],
        ["roux", "study.laneRoux", "roux"],
        ["sq1", "study.laneSq1", "square-1 square1 sq1"],
        ["4x4", "study.laneParity", "4x4 parity"],
        ["5x5", "study.laneL2E", "5x5 L2E"],
        ["fto", "study.laneL3T", "FTO L3T"],
        ["fto2", "study.laneL3T2", "FTO 2-look L3T"],
      ] as const).map(([lane, labelKey, keywords]) =>
        target(`/learn/review?lane=${lane}`, labelKey, BookOpenCheck, `review study on tap ${keywords}`)
      ),
      target("/learn/review?lane=bld&memo", "bld.practice.title", BookOpenCheck, "bld memo ghi nho blindfold"),
    ],
  },
  {
    id: "practice", labelKey: "nav.group.practice", entries: [
      alias(TIMER, "bam gio timer stopwatch scramble split smart cube"),
      target(CASE_TREND_HREF, "timer.practiceTrend.title", BarChart3, "xu huong luyen case theo thoi gian timed case practice trend algorithm stats"),
      alias(COACH, "rubik coach huan luyen thong ke ke hoach training progress"),
      alias(HISTORY, "ket qua lich su history solves replay xem lai"),
      target(HISTORY_ACTIVITY_HREF, "history.activity.title", BarChart3, "lich luyen tap heatmap calendar thoi gian khung gio practice hours time of day activity statistics"),
      target("/history?view=ao5", "history.ao5Estimate.title", BarChart3, "ao5 sub-x sub20 sub15 sub10 sub-20 sub-15 sub-10 du bao tuan uoc tinh forecast weekly goal chance probability thong ke"),
      target("/history?backup", "nav.finder.backup", HISTORY.icon, "sao luu du lieu backup restore export import cstimer json csv"),
      alias(CUBES, "so khoi rubik my cubes collection"),
      alias(VIDEO, "phan tich video reconstruction replay slow motion"),
      alias(PLAY, "rubik ao virtual cube play 3d"),
    ],
  },
  {
    id: "compete", labelKey: "nav.group.contest", entries: [
      alias(DAILY, "hang ngay daily challenge"),
      alias({ ...ROOMS, labelKey: "nav.roomsMenu" }, "phong thi dau room join competition multiplayer code"),
      alias(RANKINGS, "xep hang leaderboard competition ranking"),
      alias(PODIUM, "podium du doan prediction"),
      alias(AWARDS, "cubing awards binh chon voting"),
    ],
  },
  {
    id: "wca", labelKey: "nav.group.wca", entries: [
      alias(WCA, "lich giai wca competition calendar live"),
      alias(WCA_RANKINGS, "bang xep hang rankings wca person search tim nguoi"),
      ...(["records", "recent", "history", "stats"] as const).map(view =>
        target(`/wca?tab=rankings&view=${view}`, `wcax.view.${view}`, BarChart3, "wca records ky luc statistics thong ke")
      ),
      target("/wca/compare", "wcax.compare.title", Swords, "wca compare so sanh hai nguoi"),
      alias(WCA_RULES, "wca rules regulations community luat doi ngu"),
    ],
  },
  {
    id: "community", labelKey: "nav.community", entries: [
      alias(COMMUNITY_FEED, "bang tin feed post community"),
      alias(COMMUNITY_EXPLORE, "kham pha explore search tim nguoi"),
      alias(COMMUNITY_FRIENDS, "ban be friends"),
      alias(COMMUNITY_GROUPS, "nhom group club"),
      alias(COMMUNITY_MESSAGES, "tin nhan messages chat"),
      alias(COMMUNITY_SAVED, "da luu bookmarks saved"),
      alias(COMMUNITY_LAYOUT, "tuy chinh bo cuc layout", "wide"),
    ],
  },
  {
    id: "fun", labelKey: "nav.group.fun", entries: [
      alias(RECAP, "tong ket nam recap year statistics"),
      alias(MOSAIC, "ghep tranh mosaic picture"),
    ],
  },
  {
    id: "account", labelKey: "nav.finder.accountGroup", entries: [
      target("/profile", "account.profile", PersonCircle, "ho so ca nhan profile", "account"),
      target(PROFILE_COMPETITIONS_HREF, "account.myCompetitions", Trophy, "my competitions giai cua toi wca", "account"),
      target("/settings", "nav.settings", Settings, "cai dat settings preferences"),
      ...SETTINGS_GROUPS.map(group =>
        target(
          `/settings?group=${group.id}`, group.labelKey, Settings,
          `settings cai dat ${group.id}`, group.id === "privacy" || group.id === "account" ? "account" : undefined
        )
      ),
      target("/admin", "admin.title", ShieldCheck, "quan tri admin", "admin"),
    ],
  },
  {
    id: "info", labelKey: "nav.info", entries: [
      HOME, ...INFO_ITEMS.map(item =>
        alias(item, item === GUIDE ? "guide huong dan help faq" : item === ABOUT ? "about gioi thieu" : item.href.replaceAll("-", " "))
      ),
      ...(["learn", "practice", "compete", "wca", "faq"] as const).map(group =>
        target(`/guide/${group}`, `guide.group.${group}`, BookOpenCheck, `guide help huong dan ${group}`)
      ),
    ],
  },
];

export function normalizeFinderText(value: string) {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replaceAll("đ", "d").trim();
}

export function visibleFinderGroups(options: { signedIn: boolean; admin: boolean; wide: boolean }) {
  return FEATURE_FINDER_GROUPS.map(group => ({
    ...group,
    entries: group.entries.filter(item => {
      if (item.access === "admin") return options.signedIn && options.admin;
      if (item.access === "account") return options.signedIn;
      if (item.access === "wide") return options.wide;
      return true;
    }),
  })).filter(group => group.entries.length > 0);
}

export function filterFinderGroups(groups: readonly FinderGroup[], query: string, t: (key: string) => string) {
  const normalizedQuery = normalizeFinderText(query);
  const tokens = normalizedQuery.split(/\s+/).filter(Boolean);
  if (!tokens.length) return groups;
  return groups.map(group => ({
    ...group,
    entries: group.entries.filter(item => {
      if (normalizedQuery === normalizeFinderText(item.href)) return true;
      const text = normalizeFinderText(`${t(item.labelKey)} ${t(group.labelKey)} ${item.keywords ?? ""} ${item.searchHrefText ?? item.href}`);
      return tokens.every(token => text.includes(token));
    }),
  })).filter(group => group.entries.length > 0);
}
