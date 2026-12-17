import { useState } from "react";
import { Settings } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { NotificationList, type NotificationCenter } from "./AlertBell";

/** Số dòng mỗi phần hiện sẵn trong sheet, phần còn lại mở bằng "Xem tất cả". */
export const SHEET_NOTIFICATION_ROWS = 4;

/**
 * Thông báo trong sheet "Thêm" của điện thoại (điện thoại không có chuông trên đầu trang):
 * cùng danh sách với chuông, gọn hơn, kèm nút mở cài đặt thông báo.
 */
export function MoreSheetNotifications({
  center,
  onNavigate,
  onOpenSettings,
}: {
  center: NotificationCenter;
  onNavigate: () => void;
  onOpenSettings: () => void;
}) {
  const { t } = useLanguage();
  const [all, setAll] = useState(false);
  const hidden =
    Math.max(0, center.community.items.length - SHEET_NOTIFICATION_ROWS) + Math.max(0, center.feed.events.length - SHEET_NOTIFICATION_ROWS);
  const title = center.unread > 0 ? t("alerts.bellAllUnread", { count: center.unread }) : t("alerts.bellAll");
  return (
    <section aria-label={t("alerts.bellAll")} className="rounded-2xl bg-surface-2 p-1.5">
      <div className="flex items-center justify-between gap-2 px-2 pt-1">
        <h2 className="m-0 text-sm font-semibold text-ink">{title}</h2>
        <button
          type="button"
          onClick={onOpenSettings}
          aria-label={t("alerts.settingsOpen")}
          className="grid size-9 place-items-center rounded-full text-muted hover:bg-surface-3"
        >
          <Settings aria-hidden="true" className="text-base" />
        </button>
      </div>
      <NotificationList center={center} inMenu={false} limit={all ? undefined : SHEET_NOTIFICATION_ROWS} onNavigate={onNavigate} />
      {!all && hidden > 0 ? (
        <button type="button" onClick={() => setAll(true)} className="w-full rounded-xl px-3 py-2 text-sm font-semibold text-primary">
          {t("alerts.showAll", { count: hidden })}
        </button>
      ) : null}
    </section>
  );
}
