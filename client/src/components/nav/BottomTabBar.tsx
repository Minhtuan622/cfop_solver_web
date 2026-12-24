import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { MoreHorizontal } from "@/components/ui/Icon";
import { Sheet } from "@/components/ui/Sheet";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
import { MoreAccountCard, MorePreferences } from "./MoreAccountCard";
import { CfopAuthDialog, useCfopAccountSession } from "@/features/profile";
import { SIGN_IN_EVENT } from "@/lib/signInRequest";
import { MoreSheetNotifications, NotificationSettings, UnreadBadge, useNotificationCenter } from "@/features/alerts";
import { useChatUnreadCount } from "@/features/community/components/ChatMenu";
import { COMMUNITY, COMMUNITY_LAYOUT, COMMUNITY_MESSAGES, COMMUNITY_SECTIONS, MORE_GROUPS, PRIMARY_TABS, type NavDestination } from "./navDestinations";

// Điện thoại xoay ngang (short): màn thấp nên thanh gọn lại, chỉ còn icon, chữ vẫn đọc được bằng trình đọc màn hình.
const TAB_CLASS =
  "flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 max-[22rem]:px-0 max-[22rem]:text-[min(0.6875rem,3.4vw)] text-[min(0.75rem,3.2vw)] font-semibold leading-tight whitespace-nowrap transition-colors short:min-h-10";
const TAB_LABEL_CLASS = "short:sr-only";

const moreItems = (ids: readonly string[]) =>
  MORE_GROUPS.filter(group => ids.includes(group.id)).flatMap(group => group.items).filter(item => item !== COMMUNITY_LAYOUT);
/** Ô trang trong sheet "Thêm": gộp nhóm nhỏ lại để mọi trang hiện cùng lúc, khỏi cuộn. */
const PAGE_GROUPS = [
  { id: "learn", labelKey: "nav.learn", items: moreItems(["learn"]) },
  { id: "play", labelKey: "nav.group.practice", items: moreItems(["practice", "compete"]) },
  { id: "fun", labelKey: "nav.group.fun", items: moreItems(["fun"]) },
  { id: "wca", labelKey: "nav.group.wca", items: moreItems(["wca"]) },
  { id: "community", labelKey: "nav.community", items: moreItems(["community"]) },
];
const INFO_ITEMS = moreItems(["info"]);

/**
 * Thanh tab dưới, chỉ có trên điện thoại (App chỉ gắn nó ở chế độ điện thoại):
 * bốn đích dùng nhiều nhất, còn lại trong sheet "Thêm".
 */
export function BottomTabBar() {
  const [location] = useLocation();
  const path = location.split("?")[0];
  const { t } = useLanguage();
  const [moreOpen, setMoreOpenState] = useState(false);
  // Điện thoại không có chuông ở đầu trang: thông báo nằm trong sheet "Thêm", số chưa đọc hiện trên nút "Thêm".
  const notifications = useNotificationCenter(moreOpen);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [communityOpen, setCommunityOpen] = useState(false);
  // Tin nhắn chưa đọc hiện trên tab Cộng đồng và mục Tin nhắn, vì điện thoại không có nút tin nhắn ở đầu trang.
  const chatUnread = useChatUnreadCount();
  const setMoreOpen = (next: boolean) => {
    setMoreOpenState(next);
    if (!next && moreOpen) notifications.markAllRead();
  };
  // Phiên tài khoản nằm ở đây (không trong sheet) để hộp thoại đăng nhập còn khi sheet đóng.
  const session = useCfopAccountSession();
  const showSession = session.show;
  useEffect(() => {
    const open = () => showSession("login");
    window.addEventListener(SIGN_IN_EVENT, open);
    return () => window.removeEventListener(SIGN_IN_EVENT, open);
  }, [showSession]);
  // "Thêm" sáng khi trang đang mở không thuộc bốn tab chính (vd Bộ giải nằm dưới Giải Rubik nên tab đó sáng).
  const primaryActive = PRIMARY_TABS.some(tab => tab.active(path));
  const moreActive = !primaryActive && MORE_GROUPS.some(group => group.items.some(item => item.active(path)));

  const notificationBlock = (
    <MoreSheetNotifications
      center={notifications}
      onNavigate={() => setMoreOpen(false)}
      onOpenSettings={() => {
        setMoreOpen(false);
        setSettingsOpen(true);
      }}
    />
  );

  return (
    <>
      <nav
        data-focus-hide
        data-kb-hide
        aria-label={t("nav.main")}
        data-bottom-tabbar=""
        className="fixed inset-x-2 bottom-2 z-40 flex items-stretch gap-1 rounded-card bg-surface px-1.5 pt-1.5 max-[22rem]:gap-0 max-[22rem]:px-0.5 pb-tabbar-bar short:inset-x-auto short:left-1/2 short:w-[min(30rem,calc(100%-1rem))] short:-translate-x-1/2 short:pt-1"
      >
        {PRIMARY_TABS.map(tab => (
          <TabLink
            key={tab.href}
            tab={tab}
            active={tab.active(path)}
            // Đang ở Cộng đồng mà bấm lại tab Cộng đồng thì mở danh sách các mục (Bảng tin, Khám phá, Bạn bè…).
            onReselect={tab.href === COMMUNITY.href && COMMUNITY.active(path) ? () => setCommunityOpen(true) : undefined}
            badge={tab.href === COMMUNITY.href ? chatUnread : 0}
          />
        ))}
        <button
          type="button"
          className={cn(TAB_CLASS, moreActive ? "cfop-tab-active bg-canvas text-ink" : "text-muted")}
          aria-haspopup="dialog"
          aria-expanded={moreOpen}
          aria-label={notifications.unread > 0 ? t("nav.moreUnread", { count: notifications.unread }) : undefined}
          onClick={() => setMoreOpen(true)}
        >
          <span className="relative">
            <MoreHorizontal aria-hidden="true" className="text-xl" />
            <UnreadBadge count={notifications.unread} className="-right-3 -top-1.5" />
          </span>
          <span className={TAB_LABEL_CLASS}>{t("nav.more")}</span>
        </button>
      </nav>
      <Sheet open={moreOpen} onOpenChange={setMoreOpen} title={t("nav.moreLabel")}>
        <div className="flex flex-col gap-4">
          <MoreAccountCard session={session} onNavigate={() => setMoreOpen(false)} />
          {/* Có thông báo mới thì đưa lên đầu; không thì nằm dưới danh sách trang để mở "Thêm" là thấy chỗ cần tới. */}
          {notifications.unread > 0 ? notificationBlock : null}
          {PAGE_GROUPS.map(group => (
            <section key={group.id} aria-label={t(group.labelKey)}>
              <p className="m-0 px-2 pb-1 text-xs font-semibold text-muted">{t(group.labelKey)}</p>
              <div className="grid grid-cols-4 gap-1.5">
                {group.items.map(item => {
                  const Icon = item.icon;
                  const active = item.active(path);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMoreOpen(false)}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-2xl px-1 text-center text-xs font-semibold leading-tight",
                        active ? "bg-primary-soft text-primary" : "bg-surface-2 text-ink"
                      )}
                    >
                      <Icon aria-hidden="true" className="text-xl" />
                      {t(item.labelKey)}
                    </Link>
                  );
                })}
              </div>
            </section>
          ))}
          <MorePreferences />
          {notifications.unread > 0 ? null : notificationBlock}
          <nav aria-label={t("nav.info")} className="flex flex-wrap gap-x-4 px-2">
            {INFO_ITEMS.map(item => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMoreOpen(false)}
                aria-current={item.active(path) ? "page" : undefined}
                className="inline-flex min-h-11 items-center text-xs font-semibold text-muted"
              >
                {t(item.labelKey)}
              </Link>
            ))}
          </nav>
        </div>
      </Sheet>
      <Sheet open={communityOpen} onOpenChange={setCommunityOpen} title={t("nav.community")}>
        <div className="grid grid-cols-2 gap-2">
          {/* Điện thoại luôn một cột nên không có mục tuỳ chỉnh bố cục. */}
          {COMMUNITY_SECTIONS.filter(item => item !== COMMUNITY_LAYOUT).map(item => {
            const Icon = item.icon;
            const active = item.active(path);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setCommunityOpen(false)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-14 items-center gap-3 rounded-2xl px-4 text-sm font-semibold",
                  active ? "bg-primary-soft text-primary" : "bg-surface-2 text-ink"
                )}
              >
                <span className="relative">
                  <Icon aria-hidden="true" className="text-xl" />
                  {item.href === COMMUNITY_MESSAGES.href ? <UnreadBadge count={chatUnread} className="-right-3 -top-1.5" /> : null}
                </span>
                {t(item.labelKey)}
              </Link>
            );
          })}
        </div>
      </Sheet>
      <NotificationSettings center={notifications} open={settingsOpen} onOpenChange={setSettingsOpen} />
      <CfopAuthDialog
        open={session.open}
        mode={session.mode}
        email={session.email}
        password={session.password}
        displayName={session.displayName}
        error={session.error}
        notice={session.notice}
        pending={session.pending}
        onModeChange={session.changeMode}
        onEmailChange={session.setEmail}
        onPasswordChange={session.setPassword}
        onDisplayNameChange={session.setDisplayName}
        onSubmit={session.submit}
        onClose={session.close}
        googleEnabled={session.googleEnabled}
        onGoogleCredential={session.signInWithGoogle}
        facebookEnabled={session.facebookEnabled}
        onFacebookToken={session.signInWithFacebook}
        wcaEnabled={session.wcaEnabled}
        onWcaSignIn={session.signInWithWca}
      />
    </>
  );
}

function TabLink({ tab, active, onReselect, badge = 0 }: { tab: NavDestination; active: boolean; onReselect?: () => void; badge?: number }) {
  const { t } = useLanguage();
  const [location] = useLocation();
  const Icon = tab.icon;
  return (
    <Link
      href={tab.href}
      aria-current={active ? "page" : undefined}
      aria-haspopup={onReselect ? "dialog" : undefined}
      aria-label={badge > 0 ? t("nav.tabUnread", { name: t(tab.labelKey), count: badge }) : undefined}
      onClick={event => {
        if (onReselect) {
          event.preventDefault();
          onReselect();
          return;
        }
        // Bấm lại tab đang mở: cuộn lên đầu trang như app, không thêm một mục lịch sử trùng.
        if (location.split("?")[0] !== tab.href) return;
        event.preventDefault();
        window.scrollTo({ top: 0, behavior: "smooth" });
      }}
      className={cn(TAB_CLASS, active ? "cfop-tab-active bg-canvas text-ink" : "text-muted")}
    >
      <span className="relative">
        <Icon aria-hidden="true" className="text-xl" />
        <UnreadBadge count={badge} className="-right-3 -top-1.5" />
      </span>
      <span className={TAB_LABEL_CLASS}>{t(tab.labelKey)}</span>
    </Link>
  );
}
