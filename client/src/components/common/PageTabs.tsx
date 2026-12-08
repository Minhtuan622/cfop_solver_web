import type { ReactNode } from "react";
import { Link } from "wouter";

export type PageTabItem = { id: string; href: string; label: string; icon: ReactNode };

/** Thanh chuyển giữa các màn của cùng một khu. Là link thật, tab đang mở có `aria-current="page"`. */
/** Màn thấp (điện thoại xoay ngang): ẩn, vì thanh dọc đã có đủ các đích này; `keepOnShort` cho tab không có trên thanh dọc. */
export function PageTabs({ label, items, activeId, keepOnShort = false }: { label: string; items: readonly PageTabItem[]; activeId: string; keepOnShort?: boolean }) {
  return (
    <nav aria-label={label} className={`mx-auto flex w-fit max-w-full items-center gap-1 overflow-x-auto rounded-full bg-surface p-1.5 ${keepOnShort ? "short:p-1" : "short:hidden"}`}>
      {items.map(item => (
        <Link
          key={item.id}
          href={item.href}
          aria-current={item.id === activeId ? "page" : undefined}
          className="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full px-3 py-1.5 text-sm sm:px-4 sm:py-2 font-medium text-muted transition hover:bg-surface-2 hover:text-ink focus-visible:ring-4 focus-visible:ring-primary/20 aria-[current=page]:bg-ink aria-[current=page]:text-canvas aria-[current=page]:hover:bg-ink"
        >
          {item.icon}
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
