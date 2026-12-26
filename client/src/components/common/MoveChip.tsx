import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export type MoveState = "done" | "current" | "todo";

/** Vị trí đếm từ 1; con trỏ là số nước đã chạy. */
export function moveStateAt(position: number, cursor: number): MoveState {
  return position === cursor ? "current" : position < cursor ? "done" : "todo";
}

/** Một nước trong dãy lời giải: cùng một cách tô nước đã làm, đang chạy và chưa tới ở mọi trang. */
export function MoveChip({
  state,
  size = "md",
  inset = false,
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  state: MoveState;
  size?: "md" | "lg";
  /** Đặt trong khối nền surface-2: nước chưa tới dùng nền surface để vẫn tách được. */
  inset?: boolean;
}) {
  return (
    <button
      type="button"
      aria-current={state === "current" ? "step" : undefined}
      className={cn(
        "inline-flex items-center justify-center rounded-full font-mono font-semibold transition-colors focus-visible:ring-4 focus-visible:ring-primary/20",
        size === "lg" ? "h-11 min-w-11 px-2 text-lg" : "min-h-8 coarse:min-h-11 min-w-9 px-3 text-sm",
        state === "current" && "bg-ink text-canvas",
        state === "done" && "bg-success-soft text-success",
        state === "todo" && (inset ? "bg-surface text-ink hover:bg-surface-3" : "bg-surface-2 text-ink hover:bg-surface-3"),
        className
      )}
      {...rest}
    >
      {children}
    </button>
  );
}
