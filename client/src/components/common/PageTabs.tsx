import type { ReactNode } from "react";
import { Link } from "wouter";

export type PageTabItem = { id: string; href: string; label: string; icon: ReactNode };

/** Thanh chuyển giữa các màn của cùng một khu. Là link thật, tab đang mở có `aria-current="page"`. */
export function PageTabs({ label, items, activeId }: { label: string; items: readonly PageTabItem[]; activeId: string }) {
  return (
    <nav aria-label={label} className="inline-flex items-center gap-1 rounded-full bg-surface p-1">
      {items.map(item => (
        <Link
          key={item.id}
          href={item.href}
          aria-current={item.id === activeId ? "page" : undefined}
          className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium text-muted transition hover:bg-surface-2 hover:text-ink focus-visible:ring-4 focus-visible:ring-primary/20 aria-[current=page]:bg-primary aria-[current=page]:text-on-primary aria-[current=page]:hover:bg-primary"
        >
          {item.icon}
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
