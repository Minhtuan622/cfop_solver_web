import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

/** Dải báo danh sách đang bị thu hẹp, kèm nút bỏ. Dùng cho lọc theo ngày và bộ lọc trên điện thoại. */
export function ListNotice({ text, clearLabel, onClear, className }: { text: string; clearLabel: string; onClear: () => void; className?: string }) {
  return (
    <div className={cn("mb-3 flex flex-wrap items-center justify-between gap-2 rounded-panel bg-primary-soft px-3 py-2 text-sm", className)}>
      <span className="min-w-0 break-words font-medium text-ink">{text}</span>
      <Button variant="soft" size="sm" type="button" onClick={onClear}>{clearLabel}</Button>
    </div>
  );
}
