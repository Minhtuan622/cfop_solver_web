import { cn } from "@/lib/utils";

/**
 * Vòng xoay chờ dùng chung cho nút đang gửi và các chỗ đang tải. Vẽ bằng SVG theo màu chữ hiện tại
 * nên đứng được trên mọi nền nút mà không cần viền.
 */
export function Spinner({ className, label }: { className?: string; /** Có nhãn thì đọc màn hình đọc được; không thì ẩn. */ label?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={cn("size-4 shrink-0 animate-spin", className)}
      role={label ? "status" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      data-spinner
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3" opacity="0.25" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
