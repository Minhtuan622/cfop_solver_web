import { onBarAlready, PHONE_TAB_CHOICES, PINNABLE_PAGES, resolvePhoneTabs } from "@/components/nav/navCustomize";
import { NAV_GROUPS, type NavDestination, type NavIcon } from "@/components/nav/navDestinations";
import { Button } from "@/components/ui/Button";
import { ArrowDown, ArrowUp, MessageCircle, MoreHorizontal, X } from "@/components/ui/Icon";
import { SwitchTrack } from "@/components/ui/SwitchTrack";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  CHAT_NAV_ID,
  DEFAULT_NAV_CUSTOM,
  MAX_PHONE_TABS,
  MAX_PINNED,
  readNavCustom,
  useNavCustom,
  writeNavCustom,
} from "@/lib/navCustom";
import { useNavMode, useNavStyle } from "@/lib/navLayout";
import { cn } from "@/lib/utils";
import { useLayoutEffect, useRef, useState } from "react";

/**
 * Nút vừa bấm có thể biến mất hoặc bị khoá; `focusNext` nhận danh sách đích theo thứ tự ưu tiên rồi đặt focus
 * vào đích còn dùng được đầu tiên sau khi danh sách dựng lại, để Tab đi tiếp trong bảng.
 */
function useFocusAfterEdit() {
  const root = useRef<HTMLDivElement>(null);
  const pending = useRef<readonly string[] | null>(null);
  const [announcement, setAnnouncement] = useState("");
  useLayoutEffect(() => {
    const selectors = pending.current;
    if (!selectors) return;
    pending.current = null;
    for (const selector of selectors) {
      const target = root.current?.querySelector<HTMLElement>(`${selector}:not(:disabled)`);
      if (target) return target.focus();
    }
  });
  const focusNext = (selectors: readonly string[], message = "") => {
    pending.current = selectors;
    setAnnouncement(message);
  };
  const status = <p className="sr-only" role="status">{announcement}</p>;
  return { root, focusNext, status };
}

const tabButton = (href: string, action: string) => `[data-tab="${href}"] [data-act="${action}"]`;

/** Chọn mục hiện trên thanh điều hướng của máy đang dùng: điện thoại chỉnh thanh dưới, máy lớn chỉnh navbar. */
export function NavItemsEditor() {
  return useNavMode() === "phone" ? <PhoneTabsEditor /> : <NavbarEditor />;
}

const sectionTitle = "m-0 px-1 text-xs font-semibold text-muted";
const note = "m-0 px-1 text-sm leading-relaxed text-muted";

/** Ô chọn thêm một trang (ghim lên navbar hoặc đưa xuống thanh dưới). */
function PageChoice({ page, pressed, disabled, onClick }: { page: NavDestination; pressed?: boolean; disabled?: boolean; onClick: () => void }) {
  const { t } = useLanguage();
  const Icon = page.icon;
  return (
    <button
      type="button"
      data-page={page.href}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "flex min-h-11 min-w-0 items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-semibold leading-snug transition-colors focus-visible:ring-4 focus-visible:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-50",
        pressed ? "bg-primary-soft text-primary" : "bg-surface-2 text-ink hover:bg-surface-3"
      )}
    >
      <Icon className="shrink-0 text-lg" aria-hidden="true" />
      <span className="min-w-0 break-words">{t(page.labelKey)}</span>
    </button>
  );
}

function ResetButton({ disabled, onClick }: { disabled: boolean; onClick: () => void }) {
  const { t } = useLanguage();
  return (
    <Button size="sm" variant="soft" className="min-h-11 self-start" disabled={disabled} onClick={onClick}>
      {t("nav.custom.reset")}
    </Button>
  );
}

function PhoneTabsEditor() {
  const { t } = useLanguage();
  const [navStyle] = useNavStyle();
  const custom = useNavCustom();
  const tabs = resolvePhoneTabs(navStyle, custom.tabs);
  const hrefs = tabs.map(tab => tab.href);
  const full = tabs.length >= MAX_PHONE_TABS;
  const save = (next: string[]) => writeNavCustom({ ...readNavCustom(), tabs: next });
  const { root, focusNext, status } = useFocusAfterEdit();
  const move = (from: number, to: number) => {
    const next = [...hrefs];
    [next[from], next[to]] = [next[to]!, next[from]!];
    const moved = hrefs[from]!;
    focusNext([tabButton(moved, to < from ? "up" : "down"), tabButton(moved, to < from ? "down" : "up")]);
    save(next);
  };
  const remove = (index: number) => {
    const next = hrefs.filter((_, i) => i !== index);
    // Còn một mục thì nút của hàng đó bị khoá: sang ô thêm trang.
    focusNext([tabButton((next[index] ?? next[index - 1])!, "remove"), "[data-page]"]);
    save(next);
  };
  const add = (href: string) => {
    focusNext([tabButton(href, "remove"), tabButton(href, "up")]);
    save([...hrefs, href]);
  };
  const reset = () => {
    focusNext(['[data-act="down"]', '[data-act="up"]', "[data-page]"], t("nav.custom.resetDone"));
    writeNavCustom({ ...readNavCustom(), tabs: null });
  };

  return (
    <div ref={root} className="flex flex-col gap-4">
      {status}
      <p className={note}>{t("nav.custom.phoneHint", { max: MAX_PHONE_TABS })}</p>
      {/* Xem trước thanh dưới, vì bảng này đang che thanh thật. */}
      <div aria-hidden="true" data-nav-preview="" className="flex items-stretch rounded-card bg-surface-2 px-0.5 py-1.5">
        {tabs.map(tab => <PreviewTab key={tab.href} icon={tab.icon} label={t(tab.labelKey)} />)}
        <PreviewTab icon={MoreHorizontal} label={t("nav.more")} />
      </div>
      <ol className="m-0 flex list-none flex-col gap-2 p-0">
        {tabs.map((tab, index) => {
          const Icon = tab.icon;
          const name = t(tab.labelKey);
          return (
            <li key={tab.href} data-tab={tab.href} className="flex min-h-12 items-center gap-1 rounded-panel bg-surface-2 py-1 pl-3.5 pr-1">
              <Icon className="mr-2 shrink-0 text-lg" aria-hidden="true" />
              <span className="min-w-0 flex-1 text-sm font-semibold text-ink">{name}</span>
              <Button variant="ghost" size="plain" className="size-11" data-act="up" aria-label={t("nav.custom.moveUp", { name })} disabled={index === 0} onClick={() => move(index, index - 1)}>
                <ArrowUp aria-hidden="true" />
              </Button>
              <Button variant="ghost" size="plain" className="size-11" data-act="down" aria-label={t("nav.custom.moveDown", { name })} disabled={index === tabs.length - 1} onClick={() => move(index, index + 1)}>
                <ArrowDown aria-hidden="true" />
              </Button>
              <Button variant="ghost" size="plain" className="size-11" data-act="remove" aria-label={t("nav.custom.remove", { name })} disabled={tabs.length === 1} onClick={() => remove(index)}>
                <X aria-hidden="true" />
              </Button>
            </li>
          );
        })}
      </ol>
      {navStyle === "center" ? <p className={note}>{t("nav.custom.phoneCenter")}</p> : null}
      <section className="flex flex-col gap-2" aria-label={t("nav.custom.add")}>
        <h3 className={sectionTitle}>{t("nav.custom.add")}</h3>
        {full ? <p className={note}>{t("nav.custom.full", { max: MAX_PHONE_TABS })}</p> : null}
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
          {PHONE_TAB_CHOICES.filter(page => !hrefs.includes(page.href)).map(page => (
            <PageChoice key={page.href} page={page} disabled={full} onClick={() => add(page.href)} />
          ))}
        </div>
      </section>
      {tabs.length === 1 ? <p className={note}>{t("nav.custom.keepOne")}</p> : null}
      <ResetButton disabled={!custom.tabs} onClick={reset} />
    </div>
  );
}

function PreviewTab({ icon: Icon, label }: { icon: NavIcon; label: string }) {
  return (
    <span className="flex min-w-0 flex-1 flex-col items-center gap-0.5 py-1.5 text-[min(0.6875rem,2.9vw)] font-semibold text-muted">
      <Icon className="text-xl" aria-hidden="true" />
      <span className="max-w-full truncate">{label}</span>
    </span>
  );
}

function NavbarEditor() {
  const { t } = useLanguage();
  const [navStyle] = useNavStyle();
  const custom = useNavCustom();
  const toggleHidden = (id: string) => {
    const current = readNavCustom();
    writeNavCustom({ ...current, hidden: current.hidden.includes(id) ? current.hidden.filter(item => item !== id) : [...current.hidden, id] });
  };
  // Trang đã là mục bấm thẳng của kiểu thanh này thì không cần ghim.
  const pinnable = PINNABLE_PAGES.filter(page => !onBarAlready(navStyle, page.href));
  const pinned = pinnable.filter(page => custom.pinned.includes(page.href));
  const togglePinned = (href: string) => {
    const current = readNavCustom();
    // Giữ lại ghim của kiểu thanh khác chỉ khi còn chỗ; trang đang hiện ở đây được ưu tiên.
    const here = current.pinned.filter(item => pinnable.some(page => page.href === item));
    const elsewhere = current.pinned.filter(item => !here.includes(item));
    const next = here.includes(href) ? here.filter(item => item !== href) : [...here, href];
    writeNavCustom({ ...current, pinned: [...next, ...elsewhere].slice(0, MAX_PINNED) });
  };
  const entries = [
    ...NAV_GROUPS[navStyle].map(group => ({ id: group.id, labelKey: group.labelKey, icon: group.icon })),
    { id: CHAT_NAV_ID, labelKey: "nav.custom.chat", icon: MessageCircle },
  ];
  const untouched = !custom.hidden.length && !custom.pinned.length;
  const { root, focusNext, status } = useFocusAfterEdit();
  const reset = () => {
    focusNext(['[role="switch"]'], t("nav.custom.resetDone"));
    writeNavCustom({ ...readNavCustom(), hidden: DEFAULT_NAV_CUSTOM.hidden, pinned: DEFAULT_NAV_CUSTOM.pinned });
  };

  return (
    <div ref={root} className="flex flex-col gap-4">
      {status}
      <section className="flex flex-col gap-2" aria-label={t("nav.custom.shown")}>
        <h3 className={sectionTitle}>{t("nav.custom.shown")}</h3>
        <div className="grid gap-1.5 sm:grid-cols-2">
          {entries.map(entry => {
            const Icon = entry.icon;
            const shown = !custom.hidden.includes(entry.id);
            return (
              <button
                key={entry.id}
                type="button"
                role="switch"
                aria-checked={shown}
                onClick={() => toggleHidden(entry.id)}
                className="flex min-h-11 items-center gap-2 rounded-xl bg-surface-2 px-3 py-2 text-left text-sm font-semibold text-ink transition-colors hover:bg-surface-3 focus-visible:ring-4 focus-visible:ring-primary/20"
              >
                <Icon className="shrink-0 text-lg" aria-hidden="true" />
                <span className="min-w-0 flex-1">{t(entry.labelKey)}</span>
                <SwitchTrack checked={shown} />
              </button>
            );
          })}
        </div>
        <p className={note}>{t("nav.custom.hiddenHint")}</p>
      </section>
      <section className="flex flex-col gap-2" aria-label={t("nav.custom.pin", { max: MAX_PINNED })}>
        <h3 className={sectionTitle}>{t("nav.custom.pin", { max: MAX_PINNED })}</h3>
        {pinned.length >= MAX_PINNED ? <p className={note}>{t("nav.custom.pinFull", { max: MAX_PINNED })}</p> : null}
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
          {pinnable.map(page => {
            const pressed = custom.pinned.includes(page.href);
            return (
              <PageChoice
                key={page.href}
                page={page}
                pressed={pressed}
                disabled={!pressed && pinned.length >= MAX_PINNED}
                onClick={() => togglePinned(page.href)}
              />
            );
          })}
        </div>
      </section>
      <ResetButton disabled={untouched} onClick={reset} />
    </div>
  );
}
