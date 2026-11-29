import { Link, useLocation } from "wouter";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
import { RAIL_DESTINATIONS } from "./navDestinations";

/** Thanh dọc gọn cho tablet (768–1279px): icon trên, chữ dưới, cuộn được khi màn thấp. */
export function SideRail({ className }: { className?: string }) {
  const [location] = useLocation();
  const path = location.split("?")[0];
  const { t } = useLanguage();
  return (
    <nav
      data-focus-hide
      aria-label={t("nav.main")}
      className={cn(
        "sticky top-24 z-30 flex max-h-[calc(100dvh-7rem)] w-[4.75rem] shrink-0 flex-col gap-1 self-start overflow-y-auto rounded-card bg-surface p-1.5 scrollbar-none",
        className
      )}
    >
      {RAIL_DESTINATIONS.map(item => {
        const Icon = item.icon;
        const active = item.active(path);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-h-16 flex-col items-center justify-center gap-1 rounded-2xl px-1 text-center text-[11px] font-semibold leading-tight transition-colors",
              active ? "bg-primary-soft text-primary" : "text-muted hover:bg-surface-2 hover:text-ink"
            )}
          >
            <Icon aria-hidden="true" className="text-xl" />
            {t(item.labelKey)}
          </Link>
        );
      })}
    </nav>
  );
}
