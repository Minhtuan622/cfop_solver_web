import {
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";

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
        "mb-1 text-xs font-semibold uppercase tracking-[0.18em] text-muted",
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
        "mb-6 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between",
        // Điện thoại: mọi trang vào thẳng nội dung, không tiêu đề; chỉ giữ phần thao tác nếu có.
        "max-sm:gap-0",
        actions ? "max-sm:mb-3" : "max-sm:mb-0",
        className
      )}
    >
      <div className="min-w-0">
        {eyebrow ? (
          <span className="mb-3 inline-flex max-sm:hidden items-center gap-2 rounded-full bg-surface-2 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-muted">
            {eyebrow}
          </span>
        ) : null}
        <h1 className={cn("text-3xl font-bold tracking-tight text-ink sm:text-4xl", "max-sm:sr-only")}>
          {title}
        </h1>
        {description ? (
          <p className={cn("mt-2 max-w-3xl text-sm leading-relaxed text-muted sm:text-base", "max-sm:hidden")}>
            {description}
          </p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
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
