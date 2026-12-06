import { Link, useLocation } from "wouter";
import { useLanguage } from "@/contexts/LanguageContext";
import type { AccountNavItem } from "@/features/profile/lib/accountNavItems";
import {
  ABOUT,
  DONATE,
  DAILY,
  GUIDE,
  HISTORY,
  PLAY,
  RANKINGS,
  ROOMS,
  LEARN,
  TIMER,
  VIDEO,
  WCA,
} from "@/components/nav/navDestinations";
import { NavUtilityMenu } from "@/components/NavUtilityMenu";
import { AlertBell } from "@/features/alerts";
import { NavOverflowMenu } from "@/components/NavOverflowMenu";
import { cn } from "@/lib/utils";
import { useMediaQuery } from "@/features/play/lib/useMediaQuery";

type NavLinkEntry = { kind: "link"; item: AccountNavItem };
type NavGroupEntry = {
  kind: "group";
  id: string;
  labelKey: string;
  menuLabelKey: string;
  items: AccountNavItem[];
};

// Tabs that belong together share one dropdown so the bar stays short.
const navEntries: Array<NavLinkEntry | NavGroupEntry> = [
  { kind: "link", item: LEARN },
  {
    kind: "group",
    id: "cfop-practice-menu",
    labelKey: "nav.group.practice",
    menuLabelKey: "nav.group.practiceLabel",
    items: [TIMER, HISTORY, VIDEO, PLAY],
  },
  {
    kind: "group",
    id: "cfop-compete-menu",
    labelKey: "nav.group.compete",
    menuLabelKey: "nav.group.competeLabel",
    items: [DAILY, ROOMS, RANKINGS],
  },
  { kind: "link", item: WCA },
  {
    kind: "group",
    id: "cfop-info-menu",
    labelKey: "nav.info",
    menuLabelKey: "nav.infoLabel",
    items: [ABOUT, DONATE, GUIDE],
  },
];

export function AppNav() {
  const [location] = useLocation();
  const { t } = useLanguage();
  const [path] = location.split("?");
  // Điện thoại: không có thanh trên; tài khoản, ngôn ngữ, giao diện nằm ở thẻ đầu sheet "Thêm".
  const phone = useMediaQuery("(max-width: 767px)");
  if (phone) return <div aria-hidden="true" className="pt-nav" />;

  return (
    <header data-focus-hide className="sticky top-0 z-40 px-3 pt-nav sm:px-4 lg:px-6">
      <div className="mx-auto flex w-full max-w-7xl items-center gap-2 rounded-card bg-surface px-3 py-2 sm:px-4">
        <Link
          href="/"
          className="group flex min-w-0 items-center gap-2.5 rounded-xl focus-visible:ring-4 focus-visible:ring-primary/20"
          aria-label={t("nav.brandLabel")}
        >
          <span aria-hidden="true" className="grid h-10 w-10 shrink-0 grid-cols-2 gap-0.5 rounded-2xl bg-surface-2 p-1.5">
            <span className="rounded-md bg-phase-cross" />
            <span className="rounded-md bg-phase-oll" />
            <span className="rounded-md bg-phase-f2l" />
            <span className="rounded-md bg-phase-pll" />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-bold tracking-tight text-ink sm:text-base">
              {t("nav.brand")}
            </span>
            <span className="hidden text-xs font-semibold uppercase tracking-[0.24em] text-primary sm:block">
              Studio
            </span>
          </span>
        </Link>

        {/* Dưới 1280px: điều hướng nằm ở thanh dưới (điện thoại) hoặc thanh dọc (tablet). */}
        <nav
          className="ml-auto hidden items-center gap-1 xl:flex"
          aria-label={t("nav.main")}
        >
          {navEntries.map(entry => {
            if (entry.kind === "group")
              return (
                <NavOverflowMenu
                  key={entry.id}
                  id={entry.id}
                  labelKey={entry.labelKey}
                  menuLabelKey={entry.menuLabelKey}
                  items={entry.items}
                  path={path}
                />
              );
            const { item } = entry;
            const active = item.active(path);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center whitespace-nowrap rounded-full px-3 py-2 text-sm font-medium transition",
                  active
                    ? "bg-primary text-on-primary"
                    : "text-muted hover:bg-surface-2 hover:text-ink"
                )}
                aria-current={active ? "page" : undefined}
              >
                {t(item.labelKey)}
              </Link>
            );
          })}
        </nav>
        <div className="ml-auto flex items-center gap-1 xl:ml-2">
          <AlertBell />
          <NavUtilityMenu />
        </div>
      </div>
    </header>
  );
}
