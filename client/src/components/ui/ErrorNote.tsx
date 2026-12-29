import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Dòng báo lỗi ngay chỗ vừa thao tác (lưu, gửi, nhập liệu hỏng); đọc màn hình
 * tự đọc lên. `boxed` là khung nền đỏ nhạt cho lỗi của cả một biểu mẫu.
 * Lỗi tải trang có nút thử lại thì dùng `StatusFeedback`.
 */
export function ErrorNote({ children, boxed = false, as: Tag = "p", className, id }: { children: ReactNode; boxed?: boolean; as?: "p" | "span" | "div"; className?: string; id?: string }) {
  return (
    <Tag id={id} role="alert" className={cn("m-0 text-sm", boxed ? "rounded-panel bg-danger-soft px-4 py-3 text-ink" : "text-danger", className)}>
      {children}
    </Tag>
  );
}
