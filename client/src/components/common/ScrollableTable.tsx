import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Khung bảng cuộn ngang. Chỉ khi bảng rộng hơn khung thì mới là một điểm dừng Tab có tên, để người dùng bàn phím
 * cuộn được bằng phím mũi tên; bảng vừa khung thì không thêm điểm dừng thừa.
 */
export function ScrollableTable({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [scrolls, setScrolls] = useState(false);
  useEffect(() => {
    const node = box.current;
    if (!node) return;
    const measure = () => setScrolls(node.scrollWidth > node.clientWidth + 1);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    if (node.firstElementChild) observer.observe(node.firstElementChild);
    return () => observer.disconnect();
  }, []);
  return (
    <div
      ref={box}
      className={cn("w-full overflow-x-auto focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-primary/30", className)}
      {...(scrolls ? { role: "region", "aria-label": label, tabIndex: 0 } : {})}
    >
      {children}
    </div>
  );
}
