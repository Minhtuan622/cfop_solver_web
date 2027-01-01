import { useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useLocation } from "wouter";
import { useLanguage } from "@/contexts/LanguageContext";
import { HOME, groupActive, type NavGroup } from "@/components/nav/navDestinations";
import { resolveNavGroups } from "@/components/nav/navCustomize";
import { CHAT_NAV_ID, useNavCustom } from "@/lib/navCustom";
import { useFeaturesOff } from "@/lib/siteFeatures";
import { FeatureFinderButton } from "./FeatureFinder";
import { NavUtilityMenu } from "@/components/nav/NavUtilityMenu";
import { AlertBell } from "@/features/alerts";
import { ChatMenuButton } from "@/features/community/components/ChatMenu";
import { NavOverflowMenu } from "@/components/nav/NavOverflowMenu";
import { useTRPC } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { useNavStyle, type NavStyle, type TabletNavPosition } from "@/lib/navLayout";
import { useRailRoom } from "./useRailRoom";
import { useTallBar } from "./useTallBar";

/**
 * Navbar: chỗ chuyển trang duy nhất trên máy tính và máy tính bảng (điện thoại dùng thanh tab dưới).
 * Máy tính đặt ở trên, riêng kiểu "Cột bên trái" đặt ở cạnh; máy tính bảng đặt ở trên, dưới, trái hoặc phải theo Cài đặt.
 * `wide`: cột bên rộng (icon cạnh chữ) trên màn máy tính lớn.
 */
export function AppNav({ placement = "top", wide = false }: { placement?: TabletNavPosition; wide?: boolean }) {
  const [location] = useLocation();
  const [path] = location.split("?");
  const [navStyle] = useNavStyle();
  return placement === "left" || placement === "right" ? (
    <VerticalNav side={placement} path={path} navStyle={navStyle} wide={wide} />
  ) : (
    <HorizontalNav bottom={placement === "bottom"} path={path} navStyle={navStyle} />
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

function useBarItems(navStyle: NavStyle, path: string) {
  const custom = useNavCustom();
  const off = useFeaturesOff();
  const { groups, pinned } = resolveNavGroups(navStyle, custom, off);
  // Đang ở trang đã ghim thì chỉ mục ghim sáng, menu chứa trang đó không sáng theo.
  const onPinned = pinned.some(page => page.active(path));
  return {
    groups,
    chat: !custom.hidden.includes(CHAT_NAV_ID) && !off.has("chat"),
    menuActive: (group: NavGroup) => !onPinned && groupActive(group, path),
  };
}

function GroupEntry({ group, path, side, rich, menuActive }: { group: NavGroup; path: string; side: "top" | "bottom"; rich: boolean; menuActive: boolean }) {
  const { t } = useLanguage();
  if (group.items.length === 1) {
    const item = group.items[0];
    const active = item.active(path);
    const Icon = item.icon;
    return (
      <Link
        href={item.href}
        className={
          group.highlight
            ? cn(
                "flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full bg-primary px-5 text-sm font-semibold text-on-primary max-xl:px-3",
                active && "cfop-nav-active"
              )
            : linkClass(active)
        }
        aria-current={active ? "page" : undefined}
        title={group.pinned ? t(item.labelKey) : undefined}
      >
        {group.highlight ? <Icon aria-hidden="true" className="text-lg" /> : null}
        {/* Ghim thêm trang mà vẫn gọn một hàng: dưới 1440px chỉ hiện biểu tượng, tên vẫn đọc được. */}
        {group.pinned ? <Icon aria-hidden="true" className="text-lg min-[90rem]:hidden" /> : null}
        {group.pinned ? <span className="max-[90rem]:sr-only">{t(item.labelKey)}</span> : t(item.labelKey)}
      </Link>
    );
  }
  return (
    <NavOverflowMenu
      id={`cfop-${group.id}-menu`}
      labelKey={group.labelKey}
      menuLabelKey={group.menuLabelKey}
      items={group.items}
      sections={group.sections}
      rich={rich}
      path={path}
      side={side}
      active={menuActive}
    />
  );
}

function HorizontalNav({ bottom, path, navStyle }: { bottom: boolean; path: string; navStyle: NavStyle }) {
  const { t } = useLanguage();
  const menuSide = bottom ? "top" : "bottom";
  const centered = navStyle === "center";
  const { groups, chat, menuActive } = useBarItems(navStyle, path);
  const trpc = useTRPC();
  const account = useQuery(trpc.cfopAccount.me.queryOptions(undefined, { staleTime: 60_000, retry: false }));
  // Đăng nhập thì có thêm nút trò chuyện: máy tính bảng dọc không còn đủ chỗ cho một hàng cỡ thường.
  const crowded = (chat && Boolean(account.data)) || groups.some(group => group.pinned);
  const bar = useRef<HTMLElement>(null);
  const tall = useTallBar(bar);
  return (
    <header
      ref={bar}
      data-focus-hide
      data-bar-tall={tall ? "" : undefined}
      data-app-nav={bottom ? "bottom" : "top"}
      data-kb-hide={bottom ? "" : undefined}
      className={
        bottom
          ? cn("mx-safe fixed inset-x-2 bottom-2 z-40 rounded-card bg-surface px-1 pt-1 pb-tabbar-bar", tall && "max-h-[33dvh] overflow-y-auto")
          : cn("z-40 bg-canvas px-3 pb-2 pt-nav sm:px-4 lg:px-6", tall ? "relative" : "sticky top-0")
      }
    >
      <div className="mx-auto flex w-full max-w-[1600px] items-center gap-2 px-1 py-1 sm:px-2 lg:px-4">
        <Link
          href={HOME.href}
          className="group flex min-w-0 shrink-0 items-center justify-center gap-2.5 rounded-xl focus-visible:ring-4 focus-visible:ring-primary/20 coarse:min-h-11 coarse:min-w-11"
          aria-label={t("nav.brandLabel")}
        >
          <BrandMark />
          <span className="hidden min-w-0 truncate font-display text-lg font-bold tracking-tight text-ink xl:block">
            {t("nav.brand")}
          </span>
        </Link>
        {/* Màn hẹp hơn máy tính lớn: thu đệm (dưới xl bỏ cả mũi tên) để các mục nằm gọn một hàng. */}
        <nav
          className={cn(
            "flex min-w-0 flex-wrap items-center gap-1 max-xl:gap-0 max-2xl:[&>div>a]:px-2.5 max-2xl:[&_[aria-haspopup]]:px-2.5 max-xl:[&_[aria-haspopup]>svg]:hidden",
            centered ? "mx-auto justify-center" : "ml-auto justify-end",
            crowded && "max-lg:[&>div>a]:px-1.5 max-lg:[&>div>a]:text-xs max-lg:[&_[aria-haspopup]]:px-1.5 max-lg:[&_[aria-haspopup]]:text-xs"
          )}
          aria-label={t("nav.main")}
        >
          {groups.map(group => (
            <div key={group.id} className="contents">
              <GroupEntry group={group} path={path} side={menuSide} rich={centered} menuActive={menuActive(group)} />
            </div>
          ))}
        </nav>
        <div className="flex shrink-0 items-center gap-1 lg:ml-2">
          <FeatureFinderButton />
          {chat ? <ChatMenuButton side={menuSide} /> : null}
          <AlertBell side={menuSide} />
          <NavUtilityMenu side={menuSide} />
        </div>
      </div>
    </header>
  );
}

/** `dense`: nhiều mục thì ô thấp lại (màn thấp còn thấp thêm), để đỡ phải cuộn trên màn cao 768px. */
const railItemClass = (active: boolean, wide: boolean, dense: boolean, highlight = false) =>
  cn(
    "flex h-[4.5rem] w-full shrink-0 flex-col items-center justify-center gap-1.5 rounded-2xl px-1 text-center text-xs font-semibold leading-tight transition-colors",
    dense && "h-14 gap-1 max-xl:[@media(max-height:900px)]:h-12 max-xl:[@media(max-height:900px)]:gap-0.5",
    wide && "xl:h-11 xl:flex-row xl:justify-start xl:gap-3 xl:px-3 xl:text-left xl:text-sm",
    highlight
      ? "bg-primary text-on-primary"
      : active
        ? "cfop-nav-active bg-ink text-canvas"
        : "text-muted hover:bg-surface-2 hover:text-ink"
  );

/** Navbar dọc (máy tính bảng, và máy tính ở kiểu "Cột bên trái"): nhóm nhiều trang mở menu sang bên cạnh. */
function VerticalNav({ side, path, navStyle, wide }: { side: "left" | "right"; path: string; navStyle: NavStyle; wide: boolean }) {
  const { t } = useLanguage();
  const menuSide = side === "left" ? "right" : "left";
  const homeActive = HOME.active(path);
  const HomeIcon = HOME.icon;
  const labelClass = "max-w-full truncate";
  const { groups, chat, menuActive } = useBarItems(navStyle, path);
  const dense = navStyle === "side" || groups.length > 7;
  const rail = useRef<HTMLElement>(null);
  const cramped = useRailRoom(rail);
  return (
    <nav
      ref={rail}
      data-focus-hide
      // Firefox không tự cuộn khi mục đang focus mới hiện một phần.
      onFocus={event => {
        if (event.target.matches(":focus-visible")) event.target.scrollIntoView?.({ block: "nearest" });
      }}
      data-rail-cramped={cramped ? "" : undefined}
      data-app-nav={side}
      aria-label={t("nav.main")}
      className={cn(
        "mx-safe fixed bottom-3 top-[calc(0.75rem+env(safe-area-inset-top))] z-40 flex w-24 flex-col items-center gap-2 overflow-y-auto rounded-card bg-surface p-2 scrollbar-none",
        dense && "gap-1",
        wide && "xl:w-56",
        side === "left" ? "left-3" : "right-3"
      )}
    >
      <Link href={HOME.href} aria-current={homeActive ? "page" : undefined} className={railItemClass(homeActive, wide, dense)}>
        <HomeIcon aria-hidden="true" className="text-[1.375rem]" />
        <span className={labelClass}>{t(HOME.labelKey)}</span>
      </Link>
      <FeatureFinderButton />
      {/* Chỉ phần này cuộn: nhiều mục đến đâu thì chuông và tài khoản vẫn nằm trong màn hình. Không đủ chỗ cho
          một mục thì thôi cuộn riêng, cả cột cuộn chung. Đệm quanh danh sách để viền focus không bị cắt. */}
      <div
        data-nav-items=""
        className={cn(
          "-mx-1 -my-1 flex w-[calc(100%+0.5rem)] scroll-py-1 flex-col items-center gap-2 px-1 py-1",
          cramped ? "shrink-0" : "min-h-0 overflow-y-auto scrollbar-none",
          dense && "gap-1"
        )}
      >
        {groups.map(group => {
          const Icon = group.icon;
          if (group.items.length === 1) {
            const item = group.items[0];
            const active = item.active(path);
            return (
              <Link
                key={group.id}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={railItemClass(active, wide, dense, group.highlight)}
              >
                <Icon aria-hidden="true" className="text-[1.375rem]" />
                {group.shortLabelKey ? (
                  <>
                    {/* Cột hẹp dùng tên ngắn để không bị cắt chữ; cột rộng đủ chỗ cho tên đầy đủ. */}
                    <span className={cn(labelClass, wide && "xl:hidden")}>{t(group.shortLabelKey)}</span>
                    {wide ? <span className={cn(labelClass, "hidden xl:block")}>{t(group.labelKey)}</span> : null}
                  </>
                ) : (
                  <span className={labelClass}>{t(group.labelKey)}</span>
                )}
              </Link>
            );
          }
          const active = menuActive(group);
          return (
            <NavOverflowMenu
              key={group.id}
              id={`cfop-${group.id}-menu`}
              labelKey={group.labelKey}
              menuLabelKey={group.menuLabelKey}
              items={group.items}
              sections={group.sections}
              rich={navStyle === "center"}
              path={path}
              side={menuSide}
              active={active}
              align="start"
              showChevron={false}
              className="w-full shrink-0"
              buttonClassName={cn(
                railItemClass(active, wide, dense),
                "!rounded-2xl !px-1 !py-0",
                wide && "xl:!justify-start xl:!px-3",
                active && "cfop-nav-active !bg-ink !text-canvas"
              )}
              button={
                <span className={cn("flex max-w-full flex-col items-center gap-1.5", wide && "xl:flex-row xl:gap-3")}>
                  <Icon aria-hidden="true" className="text-[1.375rem]" />
                  <span className={labelClass}>{t(group.labelKey)}</span>
                </span>
              }
            />
          );
        })}
      </div>
      <div className={cn("mt-auto flex shrink-0 flex-col items-center gap-2 pt-3", dense && "gap-1 pt-1", wide && "xl:flex-row")}>
        {chat ? <ChatMenuButton side={menuSide} align="end" /> : null}
        <AlertBell side={menuSide} align="end" />
        <NavUtilityMenu side={menuSide} align="end" />
      </div>
    </nav>
  );
}
