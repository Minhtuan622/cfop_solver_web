import {
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";

const PAGE_WIDTH = {
  /** Trang làm việc: timer, kết quả, giải, WCA, thi đấu, cài đặt. */
  default: "max-w-6xl",
  /** Trang đọc: giới thiệu, hướng dẫn, chi tiết một giải hoặc một người. */
  narrow: "max-w-4xl",
  /** Trang ngắn một khối: 404. */
  compact: "max-w-2xl",
} as const;

/** Chỉ độ rộng và lề ngang, cho phần trang cần tự đặt khoảng trống dọc (vd. dải tab đầu trang). */
export function pageGutterClass(width: keyof typeof PAGE_WIDTH = "default", className?: string) {
  return cn("mx-auto w-full px-4 sm:px-6 lg:px-8", PAGE_WIDTH[width], className);
}

export function pageContainerClass(width: keyof typeof PAGE_WIDTH = "default", className?: string) {
  return pageGutterClass(width, cn("py-4 pb-24 lg:py-6 lg:pb-12", className));
}

/** Khung trang duy nhất: cùng độ rộng, lề và khoảng trống dưới thanh tab ở mọi trang. */
export function PageContainer({
  width = "default",
  className,
  children,
}: {
  width?: keyof typeof PAGE_WIDTH;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={pageContainerClass(width, className)}>{children}</div>
  );
}

export function LoadingTransition({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setVisible(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);
  return (
    <div
      className={cn(
        "transition-opacity duration-300",
        visible ? "opacity-100" : "opacity-0",
        className
      )}
    >
      {children}
    </div>
  );
}

export function Eyebrow({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <p
      className={cn(
        "mb-1 text-xs font-semibold text-muted",
        className
      )}
    >
      {children}
    </p>
  );
}

export function PageHeader({
  title,
  description,
  eyebrow,
  actions,
  className,
}: {
  title: string;
  description?: string;
  eyebrow?: ReactNode;
  actions?: ReactNode;
  className?: string;
  /** Giữ để tương thích: điện thoại luôn giấu tiêu đề (vẫn đọc được bằng trình đọc màn hình) và mô tả. */
  compactOnMobile?: boolean;
}) {
  return (
    <header
      className={cn(
        "mx-auto mb-10 flex max-w-3xl flex-col items-center gap-5 pt-4 text-center sm:pt-8",
        // Điện thoại: mọi trang vào thẳng nội dung, không tiêu đề; chỉ giữ phần thao tác nếu có.
        "max-sm:gap-0",
        actions ? "max-sm:mb-3" : "max-sm:mb-0",
        className
      )}
    >
      <div className="flex min-w-0 flex-col items-center">
        {eyebrow ? (
          <span className="mb-3 inline-flex max-sm:hidden items-center gap-2 rounded-full bg-surface-2 px-3.5 py-1.5 text-xs font-semibold text-muted">
            {eyebrow}
          </span>
        ) : null}
        <h1 className={cn("text-balance font-display text-4xl font-bold leading-[1.05] tracking-tight text-ink sm:text-6xl", "max-sm:sr-only")}>
          {title}
        </h1>
        {description ? (
          <p className={cn("mt-4 max-w-2xl text-balance text-base leading-relaxed text-muted sm:text-lg", "max-sm:hidden")}>
            {description}
          </p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex flex-wrap items-center justify-center gap-2">{actions}</div>
      ) : null}
    </header>
  );
}

export function SectionCard({
  title,
  description,
  actions,
  children,
  className,
}: {
  title?: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "overflow-hidden rounded-card bg-surface",
        className
      )}
    >
      {title || description || actions ? (
        <div className="flex flex-col gap-3 px-4 pb-2 pt-4 sm:flex-row sm:items-start sm:justify-between sm:px-6 sm:py-4">
          <div>
            {title ? (
              <h2 className="text-lg font-semibold text-ink">{title}</h2>
            ) : null}
            {description ? (
              <p className="mt-1 text-sm text-muted">{description}</p>
            ) : null}
          </div>
          {actions ? (
            <div className="flex flex-wrap gap-2">{actions}</div>
          ) : null}
        </div>
      ) : null}
      <div className={cn("p-4 sm:p-6", (title || description || actions) && "max-sm:pt-0")}>{children}</div>
    </section>
  );
}
