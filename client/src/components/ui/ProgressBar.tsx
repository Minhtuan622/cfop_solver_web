import { cn } from "@/lib/utils";

const heights = { xs: "h-1", sm: "h-1.5", md: "h-2" } as const;
const tones = { primary: "bg-primary", warning: "bg-warning", danger: "bg-danger" } as const;

/**
 * Thanh tiến độ dùng chung (mục tiêu ngày, bài đã học, chỗ còn trống của giải…). Dựng bằng `span`
 * nên đặt được trong nút. Có `label` thì là `progressbar` cho trình đọc màn hình; không thì chỉ để nhìn.
 */
export function ProgressBar({
  value,
  max = 100,
  label,
  valueText,
  tone = "primary",
  size = "sm",
  track = "surface-3",
  animated = false,
  className,
}: {
  value: number;
  max?: number;
  label?: string;
  /** Cách đọc giá trị, ví dụ "3/10"; mặc định là phần trăm. */
  valueText?: string;
  tone?: keyof typeof tones;
  size?: keyof typeof heights;
  track?: "surface-2" | "surface-3";
  animated?: boolean;
  className?: string;
}) {
  const percent = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <span
      className={cn("block overflow-hidden rounded-full", heights[size], track === "surface-2" ? "bg-surface-2" : "bg-surface-3", className)}
      {...(label
        ? { role: "progressbar", "aria-label": label, "aria-valuemin": 0, "aria-valuemax": max, "aria-valuenow": value, "aria-valuetext": valueText }
        : { "aria-hidden": true })}
    >
      <span className={cn("block h-full rounded-full", tones[tone], animated && "transition-[width]")} style={{ width: `${percent}%` }} />
    </span>
  );
}
