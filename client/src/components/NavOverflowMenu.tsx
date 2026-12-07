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
}: {
  items: readonly AccountNavItem[];
  path: string;
  onNavigate?: () => void;
  id?: string;
  labelKey?: string;
  menuLabelKey?: string;
}) {
  const { t } = useLanguage();
  const anyActive = items.some(item => item.active(path));

  return (
    <Dropdown
      id={id}
      menuLabel={t(menuLabelKey)}
      variant="nav"
      className="w-full lg:w-auto"
      buttonClassName={cn(
        "w-full justify-between lg:w-auto lg:justify-center",
        anyActive &&
          "bg-ink! text-canvas! hover:bg-ink! hover:text-canvas! data-[state=open]:bg-ink! data-[state=open]:text-canvas!"
      )}
      button={<span>{t(labelKey)}</span>}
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
