import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { Bell, ChevronDown, MessageCircle, MoreHorizontal } from "@/components/ui/Icon";
import { Sheet } from "@/components/ui/Sheet";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
import { FeatureFinder } from "./FeatureFinder";
import { visibleFinderGroups } from "./featureFinderDestinations";
import { MoreAccountCard, MorePreferences } from "./MoreAccountCard";
import { CfopAuthDialog, useCfopAccountSession } from "@/features/profile";
import { SIGN_IN_EVENT } from "@/lib/signInRequest";
import { focusDestination } from "@/lib/focusDestination";
import { MoreSheetNotifications, NotificationSettings, UnreadBadge, useNotificationCenter } from "@/features/alerts";
import { useChatUnreadCount } from "@/features/community/components/ChatMenu";
import { useNavStyle } from "@/lib/navLayout";
import { useNavCustom } from "@/lib/navCustom";
import { useFeaturesOff } from "@/lib/siteFeatures";
import { isPageOff } from "@shared/siteFeatures";
import { activeTabHref, resolvePhoneTabs } from "./navCustomize";
import {
  COMMUNITY,
  COMMUNITY_LAYOUT,
  COMMUNITY_MESSAGES,
  COMMUNITY_SECTIONS,
  LEARN,
  PHONE_GROUPS,
  type NavDestination,
} from "./navDestinations";

// Điện thoại xoay ngang (short): màn thấp nên thanh gọn lại, chỉ còn icon, chữ vẫn đọc được bằng trình đọc màn hình.
const TAB_CLASS =
  "flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl max-[22rem]:text-[min(0.6875rem,3.4vw)] text-[min(0.75rem,3.2vw)] font-semibold leading-tight whitespace-nowrap transition-colors short:min-h-11";
// Người dùng tự chọn mục nên có thể gặp toàn tên dài trên màn hẹp: cắt gọn thay vì đè lên ô bên cạnh.
const TAB_LABEL_CLASS = "max-w-full truncate short:sr-only";

/**
 * Thanh tab dưới, chỉ có trên điện thoại (App chỉ gắn nó ở chế độ điện thoại):
 * tối đa bốn đích (mặc định theo kiểu thanh, người dùng tự chọn được ở Cài đặt), còn lại trong sheet "Thêm". Kiểu "Bấm giờ ở giữa" có nút Bấm giờ nổi ở giữa;
 * mọi kiểu dùng chung mục lục tính năng có tìm kiếm trong sheet "Thêm".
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
  const [learnOpen, setLearnOpen] = useState(false);
  const [navStyle] = useNavStyle();
  const custom = useNavCustom();
  const off = useFeaturesOff();
  const tabs = resolvePhoneTabs(navStyle, custom.tabs, off);
  const activeHref = activeTabHref(tabs, path);
  // Thông báo mới thu thành một dòng ở đầu sheet để danh sách trang không bị đẩy xuống dưới.
  const [noticesShown, setNoticesShown] = useState(false);
  // Tin nhắn chưa đọc hiện trên tab Cộng đồng và mục Tin nhắn, vì điện thoại không có nút tin nhắn ở đầu trang.
  const chatUnread = useChatUnreadCount();
  const setMoreOpen = (next: boolean) => {
    setMoreOpenState(next);
    if (!next && moreOpen) {
      // Chưa mở dòng thông báo mới thì vẫn để là chưa đọc.
      if (noticesShown || notifications.unread === 0) notifications.markAllRead();
      setNoticesShown(false);
    }
  };
  // Phiên tài khoản nằm ở đây (không trong sheet) để hộp thoại đăng nhập còn khi sheet đóng.
  const session = useCfopAccountSession();
  const showSession = session.show;
  useEffect(() => {
    const open = () => showSession("login");
    window.addEventListener(SIGN_IN_EVENT, open);
    return () => window.removeEventListener(SIGN_IN_EVENT, open);
  }, [showSession]);
  // Rời bảng để sang trang khác thì focus đi theo trang đó.
  const leaveMore = () => {
    focusDestination();
    setMoreOpen(false);
  };
  // Bỏ tab Cộng đồng khỏi thanh thì số tin nhắn chưa đọc chuyển sang nút "Thêm".
  const hiddenChat = tabs.some(tab => tab.href === COMMUNITY.href) ? 0 : chatUnread;
  const moreUnread = notifications.unread + hiddenChat;
  // "Thêm" sáng khi trang đang mở không thuộc tab nào (vd Bộ giải nằm dưới Giải Rubik nên tab đó sáng).
  const moreActive = !activeHref && visibleFinderGroups({
    signedIn: Boolean(session.account), admin: Boolean(session.account?.isAdmin), wide: false, off,
  }).some(group => group.entries.some(item => item.active(path) || item.href.split(/[?#]/)[0] === path));
  // Đang ở Cộng đồng (hay Học) mà bấm lại tab đó thì mở danh sách các mục của nó.
  const reselect = (tab: NavDestination) => {
    if (tab.href !== activeHref) return undefined;
    if (tab.href === COMMUNITY.href) return () => setCommunityOpen(true);
    if (tab.href === LEARN.href) return () => setLearnOpen(true);
    return undefined;
  };

  const notificationBlock = (
    <MoreSheetNotifications
      center={notifications}
      onNavigate={leaveMore}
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
        className="fixed inset-x-[min(0.5rem,2.5vw)] bottom-2 z-40 flex items-stretch gap-0.5 rounded-card bg-surface px-1.5 pt-1.5 max-[22rem]:gap-0 max-[22rem]:px-0.5 pb-tabbar-bar short:inset-x-auto short:left-1/2 short:w-[min(30rem,calc(100%-1rem))] short:-translate-x-1/2 short:pt-1"
      >
        {tabs.map((tab, index) => (
          <TabLink
            key={tab.href}
            tab={tab}
            active={tab.href === activeHref}
            // Chỉ nổi khi Bấm giờ đứng đúng ô giữa (tính cả nút "Thêm").
            raised={navStyle === "center" && tab.href === "/timer" && index === tabs.length / 2}
            onReselect={reselect(tab)}
            badge={tab.href === COMMUNITY.href ? chatUnread : 0}
          />
        ))}
        <button
          type="button"
          className={cn(TAB_CLASS, moreActive ? "cfop-tab-active bg-canvas text-ink" : "text-muted")}
          aria-haspopup="dialog"
          aria-expanded={moreOpen}
          aria-label={
            hiddenChat > 0
              ? t("nav.moreUnreadAll", { count: moreUnread })
              : notifications.unread > 0 ? t("nav.moreUnread", { count: notifications.unread }) : undefined
          }
          onClick={() => setMoreOpen(true)}
        >
          <span className="relative">
            <MoreHorizontal aria-hidden="true" className="text-xl" />
            <UnreadBadge count={moreUnread} className="-right-3 -top-1.5" />
          </span>
          <span className={TAB_LABEL_CLASS}>{t("nav.more")}</span>
        </button>
      </nav>
      <Sheet open={moreOpen} onOpenChange={setMoreOpen} title={t("nav.moreLabel")} quietOpen className="animate-none">
        <div className="flex flex-col gap-4">
          <FeatureFinder
            signedIn={Boolean(session.account)}
            admin={Boolean(session.account?.isAdmin)}
            onNavigate={() => setMoreOpen(false)}
            onClose={() => setMoreOpen(false)}
            extras={(
              <div className="flex flex-col gap-4">
                <MoreAccountCard session={session} onNavigate={leaveMore} />
                {hiddenChat > 0 ? (
                  <Link
                    href={COMMUNITY_MESSAGES.href}
                    onClick={leaveMore}
                    className="flex min-h-12 items-center gap-3 rounded-2xl bg-primary-soft px-4 text-sm font-semibold text-primary"
                  >
                    <MessageCircle aria-hidden="true" className="text-lg" />
                    {t("nav.unreadMessages", { count: hiddenChat })}
                  </Link>
                ) : null}
                {notifications.unread > 0 ? (
                  <>
                    <button
                      type="button"
                      aria-expanded={noticesShown}
                      onClick={() => setNoticesShown(shown => !shown)}
                      className="flex min-h-12 items-center gap-3 rounded-2xl bg-primary-soft px-4 text-left text-sm font-semibold text-primary"
                    >
                      <Bell aria-hidden="true" className="text-lg" />
                      <span className="flex-1">{t("nav.newNotices", { count: notifications.unread })}</span>
                      <ChevronDown aria-hidden="true" className={cn("text-lg", noticesShown && "rotate-180")} />
                    </button>
                    {noticesShown ? notificationBlock : null}
                  </>
                ) : null}
                <MorePreferences />
                {notifications.unread > 0 ? null : notificationBlock}
              </div>
            )}
          />
        </div>
      </Sheet>
      <Sheet open={learnOpen} onOpenChange={setLearnOpen} title={t("nav.learn")}>
        <SectionTiles items={PHONE_GROUPS[navStyle].find(group => group.id === "learn")?.items ?? []} path={path} onNavigate={() => { focusDestination(); setLearnOpen(false); }} />
      </Sheet>
      <Sheet open={communityOpen} onOpenChange={setCommunityOpen} title={t("nav.community")}>
        {/* Điện thoại luôn một cột nên không có mục tuỳ chỉnh bố cục. */}
        <SectionTiles
          items={COMMUNITY_SECTIONS.filter(item => item !== COMMUNITY_LAYOUT && !isPageOff(item.href, off))}
          path={path}
          onNavigate={() => { focusDestination(); setCommunityOpen(false); }}
          badges={{ [COMMUNITY_MESSAGES.href]: chatUnread }}
        />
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

/** Các mục của một tab, mở khi bấm lại tab đó. */
function SectionTiles({
  items,
  path,
  onNavigate,
  badges = {},
}: {
  items: readonly NavDestination[];
  path: string;
  onNavigate: () => void;
  badges?: Record<string, number>;
}) {
  const { t } = useLanguage();
  return (
    <div className="grid grid-cols-2 gap-2">
      {items.map(item => {
        const Icon = item.icon;
        const active = item.active(path);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex min-h-14 items-center gap-3 rounded-2xl px-4 text-sm font-semibold",
              active ? "bg-primary-soft text-primary" : "bg-surface-2 text-ink"
            )}
          >
            <span className="relative">
              <Icon aria-hidden="true" className="text-xl" />
              <UnreadBadge count={badges[item.href] ?? 0} className="-right-3 -top-1.5" />
            </span>
            {t(item.labelKey)}
          </Link>
        );
      })}
    </div>
  );
}

function TabLink({
  tab,
  active,
  onReselect,
  badge = 0,
  raised = false,
}: {
  tab: NavDestination;
  active: boolean;
  onReselect?: () => void;
  badge?: number;
  /** Nút nổi ở giữa thanh. */
  raised?: boolean;
}) {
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
      className={cn(TAB_CLASS, raised ? "text-primary" : active ? "cfop-tab-active bg-canvas text-ink" : "text-muted")}
    >
      <span className={cn("relative", raised && "-top-3 -mb-3 grid size-12 place-items-center rounded-full bg-primary text-on-primary short:top-0 short:mb-0 short:size-7")}>
        <Icon aria-hidden="true" className={raised ? "text-2xl short:text-lg" : "text-xl"} />
        <UnreadBadge count={badge} className="-right-3 -top-1.5" />
      </span>
      <span className={TAB_LABEL_CLASS}>{t(tab.labelKey)}</span>
    </Link>
  );
}
