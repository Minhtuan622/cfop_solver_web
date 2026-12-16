import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const badgeTones = {
  neutral: "bg-surface-2 text-muted",
  primary: "bg-primary text-on-primary",
  warning: "bg-warning-soft text-ink",
  danger: "bg-danger-soft text-danger",
} as const;

export type BadgeTone = keyof typeof badgeTones;

/** Nhãn tròn nhỏ dùng chung: phạt +2/DNF, tên thể loại, "đã thuộc"… */
export function Badge({ tone = "neutral", className, children }: { tone?: BadgeTone; className?: string; children: ReactNode }) {
  return (
    <span className={cn("inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-semibold leading-none", badgeTones[tone], className)}>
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
