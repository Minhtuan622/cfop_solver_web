import { useState, type ReactNode } from "react";
import { ChevronDown } from "@/components/ui/Icon";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { cn } from "@/lib/utils";

/**
 * Điện thoại: một hàng gập (tên mục + dòng tóm tắt) bấm mới mở nội dung. Máy lớn: luôn hiện nội dung.
 */
export function PhoneCollapse({
  title,
  summary,
  always = false,
  children,
}: {
  title: string;
  summary?: string;
  /** Gập cả trên máy lớn, khi mục nằm ở cột hẹp. */
  always?: boolean;
  children: ReactNode;
}) {
  const phone = useMediaQuery("(max-width: 639px), (orientation: landscape) and (max-height: 540px) and (pointer: coarse)");
  const [open, setOpen] = useState(false);
  if (!phone && !always) return <>{children}</>;
  return (
    <section className="rounded-card bg-surface">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(value => !value)}
        className="flex min-h-14 w-full items-center gap-3 rounded-card px-4 py-3 text-left focus-visible:ring-4 focus-visible:ring-primary/20"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-ink">{title}</span>
          {summary ? <span className="block truncate text-xs text-muted">{summary}</span> : null}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={cn("shrink-0 text-base text-muted transition-transform", open && "rotate-180")}
        />
      </button>
      {open ? <div className="px-3 pb-3">{children}</div> : null}
    </section>
  );
}
