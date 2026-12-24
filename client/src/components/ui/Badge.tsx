import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const badgeTones = {
  neutral: "bg-surface-2 text-muted",
  strong: "bg-surface-3 text-ink",
  surface: "bg-surface text-ink",
  ink: "bg-ink text-surface",
  primary: "bg-primary text-on-primary",
  soft: "bg-primary-soft text-primary",
  accent: "bg-accent-soft text-accent",
  info: "bg-info-soft text-ink",
  success: "bg-success-soft text-success",
  successSolid: "bg-success text-on-success",
  warning: "bg-warning-soft text-ink",
  danger: "bg-danger-soft text-danger",
  dangerSolid: "bg-danger text-on-danger",
} as const;

export type BadgeTone = keyof typeof badgeTones;

/** Nhãn tròn nhỏ dùng chung: trạng thái giải, phạt +2/DNF, tên thể loại, "đã thuộc"… */
export function Badge({ tone = "neutral", className, children, ...props }: HTMLAttributes<HTMLSpanElement> & { tone?: BadgeTone }) {
  return (
    <span {...props} className={cn(/(^|\s)hidden(\s|$)/.test(className ?? "") ? "" : "inline-flex", "shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold leading-none", badgeTones[tone], className)}>
      {children}
    </span>
  );
}

/** Nhãn phạt của một lượt giải; không phạt thì không vẽ gì. */
export function PenaltyBadge({ penalty, className }: { penalty: string; className?: string }) {
  if (penalty !== "+2" && penalty !== "DNF") return null;
  return (
    <Badge tone={penalty === "+2" ? "warning" : "danger"} className={className}>
      {penalty}
    </Badge>
  );
}
