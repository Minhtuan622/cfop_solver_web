import {
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";
import { Button } from "./Button";
import { Spinner } from "./Spinner";
import { useLanguage } from "@/contexts/LanguageContext";
import { useOffline } from "@/lib/online";

const feedbackTones = {
  info: "bg-info-soft text-ink",
  success: "bg-success-soft text-ink",
  warning: "bg-warning-soft text-ink",
  danger: "bg-danger-soft text-ink",
  secondary: "bg-surface-2 text-ink",
  /** Nằm trong thẻ có sẵn: không nền, không đệm, tránh thẻ lồng thẻ. */
  plain: "bg-transparent text-ink",
} as const;

export function StatusFeedback({
  tone = "info",
  title,
  action,
  onRetry,
  className,
  children,
}: {
  tone?: keyof typeof feedbackTones;
  className?: string;
  title?: string;
  action?: ReactNode;
  /** Có thì hiện nút "Thử lại" gọi lại phép tải đã lỗi. */
  onRetry?: () => void;
  children: ReactNode;
}) {
  const { t } = useLanguage();
  return (
    <div
      className={cn(
        "flex flex-col gap-1 text-sm",
        tone !== "plain" && "rounded-panel px-4 py-3",
        feedbackTones[tone],
        className
      )}
      role={tone === "danger" ? "alert" : "status"}
    >
      {title ? <p className="font-semibold">{title}</p> : null}
      <div>{children}</div>
      {action || onRetry ? (
        <div className="mt-2 flex flex-wrap gap-2">
          {action}
          {onRetry ? (
            <Button type="button" variant="secondary" size="sm" onClick={onRetry}>
              {t("common.retry")}
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** Lần làm mới hỏng nhưng nội dung đã tải vẫn còn dưới đó: một dòng báo và nút thử lại, không thay nội dung. */
export function StaleNote({ onRetry, className }: { onRetry: () => void; className?: string }) {
  const { t } = useLanguage();
  return (
    <div role="status" className={cn("flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-panel bg-warning-soft px-4 py-2 text-sm text-ink", className)}>
      <span className="min-w-0">{t("common.stale")}</span>
      <Button type="button" variant="link" size="plain" className="text-sm coarse:min-h-11" onClick={onRetry}>
        {t("common.retry")}
      </Button>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
  flat = false,
  compact = false,
  heading = false,
}: {
  icon?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
  /** Nằm trong thẻ có sẵn: không nền riêng. */
  flat?: boolean;
  /** Danh sách hay ô con trống: một hai dòng gọn, không nền, không chiếm cả màn. */
  compact?: boolean;
  /** Cả trang chỉ có khối này: câu tiêu đề là tiêu đề chính của trang. */
  heading?: boolean;
}) {
  const Title = heading ? "h1" : "p";
  return (
    <div
      // Danh sách tải xong mà trống thì trình đọc màn hình cũng được báo.
      role={compact ? "status" : undefined}
      className={cn(
        "flex flex-col items-center justify-center text-center",
        compact ? "gap-1 px-3 py-4" : "gap-3 px-6 py-12",
        compact ? null : flat ? "max-sm:px-2 max-sm:py-6" : "rounded-card bg-surface-2/50",
        className
      )}
    >
      {icon ? (
        <div
          className="grid h-14 w-14 place-items-center rounded-2xl bg-surface-2 text-2xl text-muted"
          aria-hidden="true"
        >
          {icon}
        </div>
      ) : null}
      <Title className={cn("m-0 max-w-md", heading && "font-sans tracking-normal", compact ? "text-sm font-medium text-muted" : "text-base font-semibold text-ink")}>{title}</Title>
      {description ? (
        <p className="m-0 max-w-md text-sm text-muted">{description}</p>
      ) : null}
      {action ? <div className="mt-1">{action}</div> : null}
    </div>
  );
}

/** Chỗ đang chờ tải mà không vẽ được khung xương (mô hình 3D, khung hình): vòng xoay kèm chữ. */
export function LoadingNote({ children, className }: { children?: ReactNode; className?: string }) {
  const { t } = useLanguage();
  return (
    <span className={cn("inline-flex items-center justify-center gap-2 text-sm text-muted", className)} role="status">
      <Spinner />
      {children ?? t("common.loading")}
    </span>
  );
}

export function RefreshIndicator({
  label,
}: {
  label?: string;
}) {
  const { t } = useLanguage();
  return (
    <span
      className="inline-flex items-center gap-2 text-xs text-muted"
      role="status"
      aria-live="polite"
    >
      <Spinner className="size-3.5" />
      {label ?? t("common.refreshing")}
    </span>
  );
}

/** Trang đang chờ dữ liệu đầu tiên. Mất mạng thì nói rõ, thay vì "Đang tải" mãi. */
export function LoadingState({ title }: { title: string }) {
  return useOffline() ? <OfflineNotice /> : <EmptyState flat title={title} />;
}

/** Đang mất mạng và chưa có dữ liệu: phép tải đang đợi mạng, tự chạy tiếp khi có lại. */
export function OfflineNotice({ className }: { className?: string }) {
  const { t } = useLanguage();
  return (
    <StatusFeedback title={t("common.offlineTitle")} className={className}>
      {t("common.offlineDetail")}
    </StatusFeedback>
  );
}
