import {
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";

const PAGE_WIDTH = {
  /** Trang toàn màn hình: trang chủ, bấm giờ, kết quả. */
  wide: "max-w-[1600px]",
  /** Trang làm việc: timer, kết quả, giải, WCA, thi đấu, cài đặt. */
  default: "max-w-6xl",
  /** Trang đọc: giới thiệu, hướng dẫn, chi tiết một giải hoặc một người. */
  narrow: "max-w-4xl",
  /** Trang ngắn một khối: 404. */
  compact: "max-w-2xl",
} as const;

/** Chỉ độ rộng và lề ngang, cho phần trang cần tự đặt khoảng trống dọc (vd. dải tab đầu trang). */
export function pageGutterClass(width: keyof typeof PAGE_WIDTH = "default", className?: string) {
  return cn("mx-auto w-full px-4 sm:px-6 lg:px-10", PAGE_WIDTH[width], className);
}

export function pageContainerClass(width: keyof typeof PAGE_WIDTH = "default", className?: string) {
  return pageGutterClass(width, cn("py-4 pb-24 lg:py-6 lg:pb-12 desk:pt-2 desk:pb-4", className));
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
  quiet = false,
  mobileDescription = false,
}: {
  title: string;
  description?: string;
  eyebrow?: ReactNode;
  actions?: ReactNode;
  className?: string;
  /** Giữ để tương thích: điện thoại luôn giấu mô tả. */
  compactOnMobile?: boolean;
  /** Trang đã có tab báo vị trí: tiêu đề chỉ còn cho trình đọc màn hình, bỏ mô tả. */
  quiet?: boolean;
  /** Mô tả là thông tin phải thấy (như WCA ID), không phải lời dẫn: hiện cả trên điện thoại. */
  mobileDescription?: boolean;
}) {
  if (quiet && !actions) return <h1 className="sr-only">{title}</h1>;
  if (quiet)
    return (
      <header className={cn("mb-4 flex flex-wrap items-center justify-center gap-2 sm:mb-6", className)}>
        <h1 className="sr-only">{title}</h1>
        {actions}
      </header>
    );
  return (
    <header
      className={cn(
        "mx-auto mb-10 flex max-w-3xl flex-col items-center gap-5 pt-4 text-center sm:pt-8",
        // Điện thoại: tiêu đề display gọn, giấu mô tả để vào nội dung nhanh.
        "max-sm:mb-6 max-sm:gap-3 max-sm:pt-2",
        className
      )}
    >
      <div className="flex min-w-0 max-w-full flex-col items-center">
        {eyebrow ? (
          <span className="mb-3 inline-flex max-sm:hidden items-center gap-2 rounded-full bg-surface-2 px-3.5 py-1.5 text-xs font-semibold text-muted">
            {eyebrow}
          </span>
        ) : null}
        <h1 className={cn("max-w-full break-words text-balance font-display text-4xl font-bold leading-[1.05] tracking-tight text-ink sm:text-6xl")}>
          {title}
        </h1>
        {description ? (
          <p className={cn("mt-4 max-w-2xl text-balance text-base leading-relaxed text-muted sm:text-lg", mobileDescription ? "max-sm:mt-2 max-sm:text-sm" : "max-sm:hidden")}>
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

/**
 * Trang chia đôi (dùng hết màn hình rộng): cột trái giữ tiêu đề lớn và phần điều hướng phụ,
 * dính khi cuộn; cột phải là nội dung. Điện thoại xếp chồng, tiêu đề gọn.
 */
export function PageSplit({
  title,
  description,
  eyebrow,
  actions,
  side,
  children,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  eyebrow?: ReactNode;
  actions?: ReactNode;
  side?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16 xl:gap-24", className)}>
      <header className="min-w-0 lg:sticky lg:top-24 lg:-mx-1.5 lg:self-start lg:px-1.5 lg:pt-6 sticky-column desk:!top-2 desk:!pt-2">
        {eyebrow ? <p className="m-0 mb-3 text-sm font-semibold text-muted">{eyebrow}</p> : null}
        <h1 className="m-0 break-words text-balance font-display text-4xl font-bold leading-[0.98] tracking-tight text-ink sm:text-6xl xl:text-7xl short:!text-4xl desk:!text-5xl">
          {title}
        </h1>
        {description ? (
          <p className="m-0 mt-4 max-w-md text-base leading-relaxed text-muted max-sm:hidden sm:text-lg">{description}</p>
        ) : null}
        {actions ? <div className="mt-5 flex flex-wrap items-center gap-2">{actions}</div> : null}
        {side ? <div className="mt-6 lg:mt-10 desk:!mt-6">{side}</div> : null}
      </header>
      <div className="min-w-0 lg:pt-6 desk:!pt-2">{children}</div>
    </div>
  );
}
