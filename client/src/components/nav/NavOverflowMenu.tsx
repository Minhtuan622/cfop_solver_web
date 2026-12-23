import type { ReactNode } from "react";
import { Link } from "wouter";
import { Dropdown, DropdownItem, MENU_ITEM_CLASS } from "@/components/ui/Dropdown";
import { Check } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import type { AccountNavItem } from "@/features/profile/lib/accountNavItems";
import { cn } from "@/lib/utils";

export function NavOverflowMenu({
  items,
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
  items: readonly AccountNavItem[];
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

  return (
    <Dropdown
      id={id}
      menuLabel={t(menuLabelKey)}
      variant="nav"
      side={side}
      align={align}
      showChevron={showChevron}
      className={className}
      buttonClassName={
        buttonClassName ??
        cn(
          anyActive &&
            "cfop-nav-active bg-ink! text-canvas! hover:bg-ink! hover:text-canvas! data-[state=open]:bg-ink! data-[state=open]:text-canvas!"
        )
      }
      button={button ?? <span>{t(labelKey)}</span>}
    >
      {items.map(item => {
        const active = item.active(path);
        return (
          <DropdownItem asChild key={item.href}>
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(MENU_ITEM_CLASS, active && "font-semibold")}
              onClick={onNavigate}
            >
              {t(item.labelKey)}
              {active ? (
                <Check className="ml-auto shrink-0 text-primary" aria-hidden="true" />
              ) : null}
            </Link>
          </DropdownItem>
        );
      })}
    </Dropdown>
  );
}
