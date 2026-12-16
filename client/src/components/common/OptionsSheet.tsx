import type { ReactNode } from "react";
import { ChevronRight } from "@/components/ui/Icon";
import { Sheet } from "@/components/ui/Sheet";
import { cn } from "@/lib/utils";

/**
 * Menu "Tùy chọn" của điện thoại: một bảng trượt từ dưới lên, các mục chia nhóm có tiêu đề.
 * Thay cho việc mở các mục ngay trên trang (làm nội dung nhảy).
 */
export function OptionsSheet({
  open,
  onOpenChange,
  title,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: ReactNode;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={title}>
      <div className="flex flex-col gap-5 px-2 pb-2 pt-1">{children}</div>
    </Sheet>
  );
}

/** Một nhóm có tiêu đề nhỏ; phần thân là các hàng hoặc ô chọn xếp trong một khối bo tròn. */
export function OptionsGroup({
  title,
  children,
  className,
}: {
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="m-0 px-1 text-xs font-semibold text-muted">{title}</h3>
      <div className={cn("flex flex-col gap-2 [&>div]:mt-0", className)}>{children}</div>
    </section>
  );
}

/** Hàng bấm được: biểu tượng, nhãn, chú thích ngắn và mũi tên. */
export function OptionsRow({
  icon,
  label,
  hint,
  onClick,
  tone = "default",
  disabled,
  "data-testid": testId,
}: {
  icon?: ReactNode;
  label: string;
  hint?: string;
  onClick: () => void;
  /** "danger" cho thao tác xoá, rời phòng…: chữ và biểu tượng màu đỏ. */
  tone?: "default" | "danger";
  disabled?: boolean;
  "data-testid"?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      data-testid={testId}
      className="flex min-h-12 w-full items-center gap-3 rounded-panel bg-surface-2 px-3.5 py-2.5 text-left transition-colors hover:bg-surface-3 focus-visible:ring-4 focus-visible:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-50"
    >
      {icon ? (
        <span
          className={cn(
            "grid size-8 shrink-0 place-items-center rounded-full bg-surface text-base",
            tone === "danger" ? "text-danger" : "text-ink"
          )}
          aria-hidden="true"
        >
          {icon}
        </span>
      ) : null}
      <span className="min-w-0 flex-1">
        <span className={cn("block text-sm font-semibold", tone === "danger" ? "text-danger" : "text-ink")}>{label}</span>
        {hint ? <span className="block truncate text-xs text-muted">{hint}</span> : null}
      </span>
      <ChevronRight className="shrink-0 text-base text-muted" aria-hidden="true" />
    </button>
  );
}
