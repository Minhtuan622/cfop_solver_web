import { Link, useLocation } from "wouter";
import { useLanguage } from "@/contexts/LanguageContext";
import { HOME, NAV_GROUPS, groupActive, type NavGroup } from "@/components/nav/navDestinations";
import { NavUtilityMenu } from "@/components/nav/NavUtilityMenu";
import { AlertBell } from "@/features/alerts";
import { ChatMenuButton } from "@/features/community/components/ChatMenu";
import { NavOverflowMenu } from "@/components/nav/NavOverflowMenu";
import { cn } from "@/lib/utils";
import type { TabletNavPosition } from "@/lib/navLayout";

/**
 * Navbar: chỗ chuyển trang duy nhất trên máy tính và máy tính bảng (điện thoại dùng thanh tab dưới).
 * Máy tính luôn đặt ở trên; máy tính bảng đặt ở trên, dưới, trái hoặc phải theo Cài đặt.
 */
export function AppNav({ placement = "top" }: { placement?: TabletNavPosition }) {
  const [location] = useLocation();
  const [path] = location.split("?");
  return placement === "left" || placement === "right" ? (
    <VerticalNav side={placement} path={path} />
  ) : (
    <HorizontalNav bottom={placement === "bottom"} path={path} />
  );
}

function BrandMark() {
  return (
    <span aria-hidden="true" className="grid h-10 w-10 shrink-0 grid-cols-2 gap-0.5 rounded-2xl bg-surface p-1.5">
      <span className="rounded-md bg-phase-cross" />
      <span className="rounded-md bg-phase-oll" />
      <span className="rounded-md bg-phase-f2l" />
      <span className="rounded-md bg-phase-pll" />
    </span>
  );
}

const linkClass = (active: boolean) =>
  cn(
    "flex items-center whitespace-nowrap rounded-full px-3 py-2 text-sm font-medium transition",
    active ? "cfop-nav-active bg-ink text-canvas" : "text-muted hover:bg-surface-2 hover:text-ink"
  );

function GroupEntry({ group, path, side }: { group: NavGroup; path: string; side: "top" | "bottom" }) {
  const { t } = useLanguage();
  if (group.items.length === 1) {
    const item = group.items[0];
    const active = item.active(path);
    return (
      <Link href={item.href} className={linkClass(active)} aria-current={active ? "page" : undefined}>
        {t(item.labelKey)}
      </Link>
    );
  }
  return (
    <NavOverflowMenu
      id={`cfop-${group.id}-menu`}
      labelKey={group.labelKey}
      menuLabelKey={group.menuLabelKey}
      items={group.items}
      path={path}
      side={side}
      active={groupActive(group, path)}
    />
  );
}

function HorizontalNav({ bottom, path }: { bottom: boolean; path: string }) {
  const { t } = useLanguage();
  const menuSide = bottom ? "top" : "bottom";
  return (
    <header
      data-focus-hide
      data-app-nav={bottom ? "bottom" : "top"}
      data-kb-hide={bottom ? "" : undefined}
      className={
        bottom
          ? "mx-safe fixed inset-x-2 bottom-2 z-40 rounded-card bg-surface px-1 pt-1 pb-tabbar-bar"
          : "sticky top-0 z-40 bg-canvas px-3 pb-2 pt-nav sm:px-4 lg:px-6"
      }
    >
      <div className="mx-auto flex w-full max-w-[1600px] items-center gap-2 px-1 py-1 sm:px-2 lg:px-4">
        <Link
          href={HOME.href}
          className="group flex min-w-0 shrink-0 items-center gap-2.5 rounded-xl focus-visible:ring-4 focus-visible:ring-primary/20"
          aria-label={t("nav.brandLabel")}
        >
          <BrandMark />
          <span className="hidden min-w-0 truncate font-display text-lg font-bold tracking-tight text-ink xl:block">
            {t("nav.brand")}
          </span>
        </Link>
        {/* Màn hẹp hơn máy tính lớn: thu đệm (dưới xl bỏ cả mũi tên) để bảy nhóm nằm gọn một hàng. */}
        <nav
          className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-1 max-xl:gap-0 max-2xl:[&>div>a]:px-2.5 max-2xl:[&_[aria-haspopup]]:px-2.5 max-xl:[&_[aria-haspopup]>svg]:hidden"
          aria-label={t("nav.main")}
        >
          {NAV_GROUPS.map(group => (
            // Máy tính bảng không đủ chỗ cho menu Thông tin (đã có trong menu tài khoản), để nút không đè lên nhau.
            <div key={group.id} className={group.id === "info" ? "hidden lg:block" : "contents"}>
              <GroupEntry group={group} path={path} side={menuSide} />
            </div>
          ))}
        </nav>
        <div className="flex shrink-0 items-center gap-1 lg:ml-2">
          <ChatMenuButton side={menuSide} />
          <AlertBell side={menuSide} />
          <NavUtilityMenu side={menuSide} />
        </div>
      </div>
    </header>
  );
}

const railItemClass = (active: boolean) =>
  cn(
    "flex h-[4.5rem] w-full shrink-0 flex-col items-center justify-center gap-1.5 rounded-2xl px-1 text-center text-xs font-semibold leading-tight transition-colors",
    active ? "cfop-nav-active bg-ink text-canvas" : "text-muted hover:bg-surface-2 hover:text-ink"
  );

/** Navbar dọc cho máy tính bảng: icon trên, chữ dưới; nhóm nhiều trang mở menu sang bên cạnh. */
function VerticalNav({ side, path }: { side: "left" | "right"; path: string }) {
  const { t } = useLanguage();
  const menuSide = side === "left" ? "right" : "left";
  const homeActive = HOME.active(path);
  const HomeIcon = HOME.icon;
  return (
    <nav
      data-focus-hide
      data-app-nav={side}
      aria-label={t("nav.main")}
      className={cn(
        "mx-safe fixed bottom-3 top-[calc(0.75rem+env(safe-area-inset-top))] z-40 flex w-24 flex-col items-center gap-2 overflow-y-auto rounded-card bg-surface p-2 scroll-hidden",
        side === "left" ? "left-3" : "right-3"
      )}
    >
      <Link href={HOME.href} aria-current={homeActive ? "page" : undefined} className={railItemClass(homeActive)}>
        <HomeIcon aria-hidden="true" className="text-[1.375rem]" />
        <span className="max-w-full truncate">{t(HOME.labelKey)}</span>
      </Link>
      {NAV_GROUPS.map(group => {
        const Icon = group.icon;
        if (group.items.length === 1) {
          const item = group.items[0];
          const active = item.active(path);
          return (
            <Link key={group.id} href={item.href} aria-current={active ? "page" : undefined} className={railItemClass(active)}>
              <Icon aria-hidden="true" className="text-[1.375rem]" />
              <span className="max-w-full truncate">{t(group.labelKey)}</span>
            </Link>
          );
        }
        const active = groupActive(group, path);
        return (
          <NavOverflowMenu
            key={group.id}
            id={`cfop-${group.id}-menu`}
            labelKey={group.labelKey}
            menuLabelKey={group.menuLabelKey}
            items={group.items}
            path={path}
            side={menuSide}
            active={active}
            align="start"
            showChevron={false}
            className="w-full shrink-0"
            buttonClassName={cn(
              railItemClass(active),
              "!rounded-2xl !px-1 !py-0",
              active && "cfop-nav-active !bg-ink !text-canvas"
            )}
            button={
              <span className="flex max-w-full flex-col items-center gap-1.5">
                <Icon aria-hidden="true" className="text-[1.375rem]" />
                <span className="max-w-full truncate">{t(group.labelKey)}</span>
              </span>
            }
          />
        );
      })}
      <div className="mt-auto flex shrink-0 flex-col items-center gap-2 pt-3">
        <ChatMenuButton side={menuSide} align="end" />
        <AlertBell side={menuSide} align="end" />
        <NavUtilityMenu side={menuSide} align="end" />
      </div>
    </nav>
  );
}
