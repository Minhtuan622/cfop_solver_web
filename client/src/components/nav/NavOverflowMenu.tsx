import type { ReactNode } from "react";
import { Link } from "wouter";
import { Dropdown, DropdownItem, MENU_ITEM_CLASS, MENU_LABEL_CLASS } from "@/components/ui/Dropdown";
import { Check } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import type { NavDestination, NavSection } from "./navDestinations";
import { cn } from "@/lib/utils";

export function NavOverflowMenu({
  items,
  sections,
  rich = false,
  path,
  onNavigate,
  id = "cfop-overflow-menu",
  labelKey = "nav.more",
  menuLabelKey = "nav.moreLabel",
  side,
  align,
  className,
  buttonClassName,
  button,
  showChevron,
  active,
}: {
  items: readonly NavDestination[];
  /** Chia menu thành các cột có tiêu đề. */
  sections?: readonly NavSection[];
  /** Mỗi mục là một ô có icon (kiểu Bấm giờ ở giữa). */
  rich?: boolean;
  path: string;
  onNavigate?: () => void;
  id?: string;
  labelKey?: string;
  menuLabelKey?: string;
  side?: "top" | "right" | "bottom" | "left";
  align?: "start" | "end";
  className?: string;
  /** Lớp cho nút; mặc định là nút chữ của navbar ngang (tô đậm khi đang ở một trang trong nhóm). */
  buttonClassName?: string;
  /** Nội dung nút; mặc định là tên nhóm. */
  button?: ReactNode;
  showChevron?: boolean;
  /** Nhóm đang sáng; mặc định là khi một mục trong nhóm đang mở. */
  active?: boolean;
}) {
  const { t } = useLanguage();
  const anyActive = active ?? items.some(item => item.active(path));
  const columns = sections && sections.length > 1;

  const entry = (item: NavDestination) => {
    const current = item.active(path);
    const Icon = item.icon;
    return (
      <DropdownItem asChild key={item.href}>
        <Link
          href={item.href}
          aria-current={current ? "page" : undefined}
          className={cn(MENU_ITEM_CLASS, rich && "min-h-12 gap-3", current && "font-semibold")}
          onClick={onNavigate}
        >
          {rich ? (
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface-2 text-primary">
              <Icon aria-hidden="true" className="text-lg" />
            </span>
          ) : null}
          {t(item.labelKey)}
          {current ? <Check className="ml-auto shrink-0 text-primary" aria-hidden="true" /> : null}
        </Link>
      </DropdownItem>
    );
  };

  return (
    <Dropdown
      id={id}
      menuLabel={t(menuLabelKey)}
      variant="nav"
      side={side}
      align={align}
      showChevron={showChevron}
      className={className}
      menuClassName={columns ? "w-[28rem] max-w-[calc(100vw-1rem)]" : undefined}
      buttonClassName={
        buttonClassName ??
        cn(
          anyActive &&
            "cfop-nav-active bg-ink! text-canvas! hover:bg-ink! hover:text-canvas! data-[state=open]:bg-ink! data-[state=open]:text-canvas!"
        )
      }
      button={button ?? <span>{t(labelKey)}</span>}
    >
      {sections ? (
        <div className={cn("grid gap-x-2", columns && "grid-cols-2")}>
          {sections.map(part => (
            <div key={part.labelKey} role="group" aria-label={t(part.labelKey)} className="flex min-w-0 flex-col gap-0.5">
              <p className={cn("m-0", MENU_LABEL_CLASS)}>{t(part.labelKey)}</p>
              {part.items.map(entry)}
            </div>
          ))}
        </div>
      ) : (
        items.map(entry)
      )}
    </Dropdown>
  );
}
