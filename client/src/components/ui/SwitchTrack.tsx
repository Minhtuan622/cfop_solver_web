import { cn } from "@/lib/utils";

/** Hình công tắc bật/tắt dùng chung; phần bấm và trạng thái do nơi dùng lo. */
export function SwitchTrack({ checked, className }: { checked: boolean; className?: string }) {
  return (
    <span aria-hidden="true" className={cn("relative block h-6 w-11 shrink-0 rounded-full transition", checked ? "bg-primary" : "bg-surface-3", className)}>
      <span className={cn("absolute top-0.5 size-5 rounded-full bg-white transition-all", checked ? "left-5.5" : "left-0.5")} />
    </span>
  );
}
