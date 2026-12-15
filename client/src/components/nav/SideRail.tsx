import { Link, useLocation } from "wouter";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
import { RAIL_DESTINATIONS } from "./navDestinations";

/** Nhãn ngắn trên thanh dọc để mỗi mục nằm gọn một dòng. */
const RAIL_SHORT_LABEL: Record<string, string> = {
  "/video": "nav.video.short",
  "/guide": "nav.guide.short",
};

/** Thanh dọc gọn cho tablet (768–1023px): icon trên, chữ dưới, cuộn được khi màn thấp. */
export function SideRail({ className }: { className?: string }) {
  const [location] = useLocation();
  const path = location.split("?")[0];
  const { t } = useLanguage();
  return (
    <nav
      data-focus-hide
      aria-label={t("nav.main")}
      className={cn(
        "sticky top-20 z-30 flex max-h-[calc(100dvh-6rem)] w-[5.5rem] shrink-0 flex-col gap-1 self-start overflow-y-auto rounded-card bg-canvas p-1.5 scrollbar-none short:top-2 short:max-h-[calc(100dvh-7.5rem)] short:w-14",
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
              "flex min-h-16 shrink-0 flex-col items-center justify-center gap-1 rounded-2xl px-1 text-center text-xs font-semibold leading-tight transition-colors short:min-h-11",
              active ? "bg-surface text-ink" : "text-muted hover:bg-surface-2 hover:text-ink"
            )}
          >
            <Icon aria-hidden="true" className="text-xl" />
            <span className="max-w-full truncate short:sr-only">{t(RAIL_SHORT_LABEL[item.href] ?? item.labelKey)}</span>
          </Link>
        );
      })}
    </nav>
  );
}
