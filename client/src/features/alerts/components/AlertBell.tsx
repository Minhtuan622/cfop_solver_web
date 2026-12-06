import { useState } from "react";
import { Link } from "wouter";
import { Dropdown, DropdownItem, MENU_ITEM_CLASS, MENU_LABEL_CLASS } from "@/components/ui/Dropdown";
import { Bell, Settings } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
import { alertText, type AlertEvent } from "../../../../../shared/wcaAlerts";
import { useAlertFeed } from "../lib/useAlerts";
import { AlertSettingsDialog } from "./AlertSettingsDialog";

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
            {unread ? <span className="rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-semibold text-on-primary">{t("alerts.new")}</span> : null}
          </span>
          <span className="text-sm text-muted">{text.body}</span>
          <span className="text-xs text-muted">{relativeTime(event.createdAt, language)}</span>
        </span>
      </Link>
    </DropdownItem>
  );
}

/** Chuông thông báo kỷ lục và giải đấu WCA; không cần đăng nhập, cài đặt lưu trên thiết bị. */
export function AlertBell() {
  const { t } = useLanguage();
  const { events, unread, markAllRead, prefs, setPrefs, loading, failed } = useAlertFeed();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const label = unread > 0 ? t("alerts.bellUnread", { count: unread }) : t("alerts.bell");
  return (
    <>
      <Dropdown
        id="cfop-alerts-menu"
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
                className="absolute -right-0.5 -top-0.5 grid min-w-4 place-items-center rounded-full bg-danger px-1 text-[10px] font-semibold leading-4 text-on-danger"
              >
                {unread > 9 ? "9+" : unread}
              </span>
            ) : null}
          </>
        }
      >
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
      {settingsOpen ? <AlertSettingsDialog open onOpenChange={setSettingsOpen} prefs={prefs} setPrefs={setPrefs} /> : null}
    </>
  );
}
