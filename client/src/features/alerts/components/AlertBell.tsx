import { lazy, Suspense, useState } from "react";
import { Link } from "wouter";
import { Dropdown, DropdownItem, MENU_ITEM_CLASS, MENU_LABEL_CLASS } from "@/components/ui/Dropdown";
import { Bell, Settings } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import { alertText, daysUntilStart, type AlertEvent } from "../../../../../shared/wcaAlerts";
import { useAlertFeed } from "../lib/useAlerts";

// Hộp cài đặt chỉ tải khi mở, để thanh điều hướng không kéo theo Select/Checkbox ở lần tải đầu.
const AlertSettingsDialog = lazy(() =>
  import("./AlertSettingsDialog").then(module => ({ default: module.AlertSettingsDialog }))
);

function relativeTime(createdAt: number, language: "vi" | "en") {
  const minutes = Math.max(1, Math.round((Date.now() - createdAt) / 60_000));
  const format = new Intl.RelativeTimeFormat(language === "vi" ? "vi" : "en", { numeric: "auto" });
  if (minutes < 60) return format.format(-minutes, "minute");
  if (minutes < 1440) return format.format(-Math.round(minutes / 60), "hour");
  return format.format(-Math.round(minutes / 1440), "day");
}

function AlertRow({ event, unread }: { event: AlertEvent; unread: boolean }) {
  const { language, t } = useLanguage();
  const text = alertText(event.payload, language);
  return (
    <DropdownItem asChild>
      <Link href={text.url} className={cn(MENU_ITEM_CLASS, "items-start", unread && "bg-primary-soft")}>
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="flex items-center gap-2 text-sm font-semibold text-ink">
            {text.title}
            {unread ? <span className="rounded-full bg-primary px-1.5 py-0.5 text-xs font-semibold text-on-primary">{t("alerts.new")}</span> : null}
          </span>
          <span className="text-sm text-muted">{text.body}</span>
          <span className="text-xs text-muted">{relativeTime(event.createdAt, language)}</span>
        </span>
      </Link>
    </DropdownItem>
  );
}

/** Đếm ngược các giải đã đăng ký (cần tài khoản đã liên kết WCA ID). */
function MyCountdown({ wcaId }: { wcaId: string | null }) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const mine = useQuery(trpc.cfopAccount.wca.myCompetitions.queryOptions(undefined, { enabled: Boolean(wcaId), staleTime: 5 * 60_000, retry: false }));
  const items = (mine.data?.upcoming ?? []).slice(0, 3);
  if (items.length === 0) return null;
  const now = Date.now();
  return (
    <div className="mb-1 rounded-lg bg-surface-2 pb-1">
      <div className={MENU_LABEL_CLASS}>{t("alerts.mine.title")}</div>
      {items.map(({ competition }) => {
        const days = daysUntilStart(competition.startDate, now);
        return (
          <DropdownItem asChild key={competition.id}>
            <Link href={`/wca/competitions/${encodeURIComponent(competition.id)}`} className={cn(MENU_ITEM_CLASS, "justify-between")}>
              <span className="min-w-0 truncate text-sm text-ink">{competition.name}</span>
              <span className="shrink-0 text-sm font-semibold tabular-nums text-primary">
                {days === null ? t("alerts.mine.today") : days === 1 ? t("alerts.mine.day") : t("alerts.mine.days", { count: days })}
              </span>
            </Link>
          </DropdownItem>
        );
      })}
    </div>
  );
}

/** Chuông thông báo kỷ lục và giải đấu WCA; không cần đăng nhập, cài đặt lưu trên thiết bị. */
export function AlertBell({ side, align }: { side?: "top" | "right" | "bottom" | "left"; align?: "start" | "end" } = {}) {
  const { t } = useLanguage();
  const { events, unread, markAllRead, prefs, setPrefs, loading, failed } = useAlertFeed();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const label = unread > 0 ? t("alerts.bellUnread", { count: unread }) : t("alerts.bell");
  return (
    <>
      <Dropdown
        id="cfop-alerts-menu"
        side={side}
        align={align}
        label={label}
        title={t("alerts.bell")}
        menuLabel={t("alerts.menuTitle")}
        menuClassName="max-h-[70dvh] w-96 max-w-[calc(100vw-1rem)]"
        buttonClassName="relative bg-transparent px-2 hover:bg-surface-3"
        showChevron={false}
        onOpenChange={open => {
          if (!open) markAllRead();
        }}
        button={
          <>
            <Bell className="text-base" />
            {unread > 0 ? (
              <span
                aria-hidden="true"
                className="absolute -right-0.5 -top-0.5 grid min-w-4 place-items-center rounded-full bg-danger px-1 text-xs font-semibold leading-4 text-on-danger"
              >
                {unread > 9 ? "9+" : unread}
              </span>
            ) : null}
          </>
        }
      >
        <MyCountdown wcaId={prefs.wcaId} />
        <div className={MENU_LABEL_CLASS}>{t("alerts.menuTitle")}</div>
        {loading ? <p className="px-3 py-2 text-sm text-muted">{t("alerts.loading")}</p> : null}
        {failed && events.length === 0 ? <p className="px-3 py-2 text-sm text-muted">{t("alerts.failed")}</p> : null}
        {!loading && !failed && events.length === 0 ? <p className="px-3 py-2 text-sm text-muted">{t("alerts.empty")}</p> : null}
        {events.map((event, index) => (
          <AlertRow key={event.id} event={event} unread={index < unread} />
        ))}
        <DropdownItem className={cn(MENU_ITEM_CLASS, "mt-1")} onSelect={() => setSettingsOpen(true)}>
          <Settings className="text-base" aria-hidden="true" />
          {t("alerts.settingsOpen")}
        </DropdownItem>
      </Dropdown>
      {settingsOpen ? (
        <Suspense fallback={null}>
          <AlertSettingsDialog open onOpenChange={setSettingsOpen} prefs={prefs} setPrefs={setPrefs} />
        </Suspense>
      ) : null}
    </>
  );
}
