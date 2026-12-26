import { lazy, Suspense, useState } from "react";
import { Link } from "wouter";
import { Dropdown, DropdownItem, MENU_ITEM_CLASS, MENU_LABEL_CLASS } from "@/components/ui/Dropdown";
import { Bell, Settings, ShieldCheck, Trophy } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import { alertText, daysUntilStart, type AlertEvent } from "../../../../../shared/wcaAlerts";
import { notificationHref, notificationSentence, type NotificationItem } from "../../../../../shared/notifications";
import { useAlertFeed } from "../lib/useAlerts";
import { useAlertAccountLink, useCommunityNotifications } from "../lib/useCommunityNotifications";
import { EmptyState, StatusFeedback } from "@/components/ui/StudioFeedback";
import { Badge } from "@/components/ui/Badge";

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

/** Trong chuông mỗi dòng là một mục menu; trong sheet "Thêm" trên điện thoại thì là liên kết thường. */
function RowShell({ inMenu, children }: { inMenu: boolean; children: React.ReactElement }) {
  return inMenu ? <DropdownItem asChild>{children}</DropdownItem> : children;
}

const SHEET_ROW_CLASS = "flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-ink";

function AlertRow({ event, unread, inMenu, onNavigate }: { event: AlertEvent; unread: boolean; inMenu: boolean; onNavigate?: () => void }) {
  const { language, t } = useLanguage();
  const text = alertText(event.payload, language);
  return (
    <RowShell inMenu={inMenu}>
      <Link href={text.url} onClick={onNavigate} className={cn(inMenu ? MENU_ITEM_CLASS : SHEET_ROW_CLASS, "items-start", unread && "bg-primary-soft")}>
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="flex items-center gap-2 text-sm font-semibold text-ink">
            {text.title}
            {unread ? <Badge tone="primary">{t("alerts.new")}</Badge> : null}
          </span>
          <span className="text-sm text-muted">{text.body}</span>
          <span className="text-xs text-muted">{relativeTime(event.createdAt, language)}</span>
        </span>
      </Link>
    </RowShell>
  );
}

function MiniAvatar({ name, src }: { name: string; src: string }) {
  if (src) return <img src={src} alt="" className="size-9 shrink-0 rounded-full bg-surface-3 object-cover" loading="lazy" />;
  return (
    <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-3 text-sm font-semibold text-ink">
      {name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}

/** Một thông báo cộng đồng: ảnh người làm, câu chính (in đậm tên), trích dẫn nếu có và thời gian. */
function CommunityRow({ item, viewerId, inMenu, onNavigate }: { item: NotificationItem; viewerId: number; inMenu: boolean; onNavigate?: () => void }) {
  const { language } = useLanguage();
  const sentence = notificationSentence(item, language);
  const name = item.actor.displayName;
  const startsWithName = item.kind !== "report_done" && item.kind !== "award" && item.kind !== "prediction" && sentence.startsWith(name);
  return (
    <RowShell inMenu={inMenu}>
      <Link
        href={notificationHref(item, viewerId)}
        onClick={onNavigate}
        className={cn(inMenu ? MENU_ITEM_CLASS : SHEET_ROW_CLASS, "items-start gap-3", !item.read && "bg-primary-soft")}
      >
        {item.kind === "report_done" ? (
          // Kết quả báo cáo đến từ ban quản trị, không hiện ảnh hay tên quản trị viên nào đã xử lý.
          <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
            <ShieldCheck className="text-lg" />
          </span>
        ) : item.kind === "award" || item.kind === "prediction" ? (
          <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
            <Trophy className="text-lg" />
          </span>
        ) : (
          <MiniAvatar name={name} src={item.actor.avatarUrl} />
        )}
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="text-sm text-ink">
            {startsWithName ? (
              <>
                <span className="font-semibold">{name}</span>
                {sentence.slice(name.length)}
              </>
            ) : (
              sentence
            )}
          </span>
          {item.snippet ? <span className="line-clamp-2 text-sm text-muted">{item.snippet}</span> : null}
          <span className="text-xs text-muted">{relativeTime(item.updatedAt, language)}</span>
        </span>
      </Link>
    </RowShell>
  );
}

/** Đếm ngược các giải đã đăng ký (cần tài khoản đã liên kết WCA ID). */
function MyCountdown({ wcaId, inMenu, onNavigate }: { wcaId: string | null; inMenu: boolean; onNavigate?: () => void }) {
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
          <RowShell inMenu={inMenu} key={competition.id}>
            <Link
              href={`/wca/competitions/${encodeURIComponent(competition.id)}`}
              onClick={onNavigate}
              className={cn(inMenu ? MENU_ITEM_CLASS : SHEET_ROW_CLASS, "justify-between")}
            >
              <span className="min-w-0 truncate text-sm text-ink">{competition.name}</span>
              <span className="shrink-0 text-sm font-semibold tabular-nums text-primary">
                {days === null ? t("alerts.mine.today") : days === 1 ? t("alerts.mine.day") : t("alerts.mine.days", { count: days })}
              </span>
            </Link>
          </RowShell>
        );
      })}
    </div>
  );
}

/**
 * Tất cả những gì chuông cần: thông báo WCA (lưu trên thiết bị) và, khi đã đăng nhập, thông báo cộng đồng.
 * `open` là chuông (hay sheet "Thêm" trên điện thoại) đang mở; đóng lại thì gọi `markAllRead`.
 */
export function useNotificationCenter(open: boolean) {
  const trpc = useTRPC();
  const feed = useAlertFeed();
  const account = useQuery(trpc.cfopAccount.me.queryOptions(undefined, { staleTime: 60_000, retry: false }));
  const accountId = account.data?.id ?? null;
  const community = useCommunityNotifications(accountId, open);
  useAlertAccountLink(accountId, account.isSuccess, feed.prefs);
  const markFeedRead = feed.markAllRead;
  const markCommunityRead = community.markAllRead;
  return {
    feed,
    community,
    accountId,
    unread: feed.unread + community.unread,
    markAllRead: () => {
      markFeedRead();
      markCommunityRead();
    },
  };
}

export type NotificationCenter = ReturnType<typeof useNotificationCenter>;

/** Danh sách thông báo dùng chung cho chuông (menu) và sheet "Thêm" trên điện thoại. */
export function NotificationList({
  center,
  inMenu,
  limit,
  onNavigate,
}: {
  center: NotificationCenter;
  inMenu: boolean;
  /** Số dòng tối đa mỗi phần; bỏ trống là hiện hết. */
  limit?: number;
  onNavigate?: () => void;
}) {
  const { t } = useLanguage();
  const { feed, community, accountId } = center;
  const communityItems = limit ? community.items.slice(0, limit) : community.items;
  const events = limit ? feed.events.slice(0, limit) : feed.events;
  const communityQuiet = !community.signedIn || (!community.loading && !community.failed && community.items.length === 0);
  // Chưa có gì ở cả hai phần thì một dòng là đủ, để sheet "Thêm" không bị hai khối trống chiếm chỗ.
  if (communityQuiet && !feed.loading && !feed.failed && feed.events.length === 0) {
    return (
      <>
        <MyCountdown wcaId={feed.prefs.wcaId} inMenu={inMenu} onNavigate={onNavigate} />
        <p className="m-0 px-3 py-2 text-sm text-muted">{t("alerts.none")}</p>
      </>
    );
  }
  return (
    <>
      {community.signedIn && accountId !== null ? (
        <div className="mb-1 pb-1">
          <div className={MENU_LABEL_CLASS}>{t("alerts.community.title")}</div>
          {community.loading ? <p className="px-3 py-2 text-sm text-muted">{t("alerts.loading")}</p> : null}
          {community.failed && community.items.length === 0 ? <StatusFeedback tone="plain" className="px-3 py-2" onRetry={community.retry}>{t("alerts.failed")}</StatusFeedback> : null}
          {!community.loading && !community.failed && community.items.length === 0 ? (
            <p className="px-3 py-2 text-sm text-muted">{t("alerts.community.empty")}</p>
          ) : null}
          {communityItems.map(item => (
            <CommunityRow key={item.id} item={item} viewerId={accountId} inMenu={inMenu} onNavigate={onNavigate} />
          ))}
        </div>
      ) : null}
      <MyCountdown wcaId={feed.prefs.wcaId} inMenu={inMenu} onNavigate={onNavigate} />
      <div className={MENU_LABEL_CLASS}>{t("alerts.menuTitle")}</div>
      {feed.loading ? <p className="px-3 py-2 text-sm text-muted">{t("alerts.loading")}</p> : null}
      {feed.failed && feed.events.length === 0 ? <StatusFeedback tone="plain" className="px-3 py-2" onRetry={feed.retry}>{t("alerts.failed")}</StatusFeedback> : null}
      {!feed.loading && !feed.failed && feed.events.length === 0 ? <EmptyState compact title={t("alerts.empty")} /> : null}
      {events.map((event, index) => (
        <AlertRow key={event.id} event={event} unread={index < feed.unread} inMenu={inMenu} onNavigate={onNavigate} />
      ))}
    </>
  );
}

/** Hộp cài đặt thông báo, chỉ tải khi mở. */
export function NotificationSettings({ center, open, onOpenChange }: { center: NotificationCenter; open: boolean; onOpenChange: (open: boolean) => void }) {
  if (!open) return null;
  return (
    <Suspense fallback={null}>
      <AlertSettingsDialog open onOpenChange={onOpenChange} prefs={center.feed.prefs} setPrefs={center.feed.setPrefs} />
    </Suspense>
  );
}

/** Số chưa đọc trên chuông, hiện 9+ khi nhiều. */
export function UnreadBadge({ count, className }: { count: number; className?: string }) {
  if (count <= 0) return null;
  return (
    <span
      aria-hidden="true"
      className={cn(
        "absolute grid min-w-4 place-items-center rounded-full bg-danger px-1 text-xs font-semibold leading-4 text-on-danger",
        className ?? "-right-0.5 -top-0.5"
      )}
    >
      {count > 9 ? "9+" : count}
    </span>
  );
}

/**
 * Chuông thông báo trên thanh điều hướng máy tính: kỷ lục và giải đấu WCA (không cần đăng nhập, cài đặt
 * lưu trên thiết bị), và khi đã đăng nhập thì thêm thông báo cộng đồng (theo dõi, kết bạn, thích,
 * bình luận, tin nhắn, lời mời).
 */
export function AlertBell({ side, align }: { side?: "top" | "right" | "bottom" | "left"; align?: "start" | "end" } = {}) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const center = useNotificationCenter(open);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const signedIn = center.community.signedIn;
  const unread = center.unread;
  const bellName = signedIn ? t("alerts.bellAll") : t("alerts.bell");
  const label = unread > 0 ? t(signedIn ? "alerts.bellAllUnread" : "alerts.bellUnread", { count: unread }) : bellName;
  return (
    <>
      <Dropdown
        id="cfop-alerts-menu"
        side={side}
        align={align}
        label={label}
        title={bellName}
        menuLabel={signedIn ? t("alerts.bellAll") : t("alerts.menuTitle")}
        menuClassName="max-h-[70dvh] w-96 max-w-[calc(100vw-1rem)]"
        buttonClassName="relative bg-transparent px-2 hover:bg-surface-3"
        showChevron={false}
        onOpenChange={next => {
          setOpen(next);
          if (!next) center.markAllRead();
        }}
        button={
          <>
            <Bell className="text-base" />
            <UnreadBadge count={unread} />
          </>
        }
      >
        <NotificationList center={center} inMenu />
        <DropdownItem className={cn(MENU_ITEM_CLASS, "mt-1")} onSelect={() => setSettingsOpen(true)}>
          <Settings className="text-base" aria-hidden="true" />
          {t("alerts.settingsOpen")}
        </DropdownItem>
      </Dropdown>
      <NotificationSettings center={center} open={settingsOpen} onOpenChange={setSettingsOpen} />
    </>
  );
}
