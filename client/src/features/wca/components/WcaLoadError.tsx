import { StatusFeedback } from "@/components/ui/StudioFeedback";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage, trpcCode } from "@/lib/apiError";

/** Lỗi tải dữ liệu WCA, dùng chung cho mọi trang. Không tìm thấy thì thử lại cũng vậy, nên chỉ báo. */
export function WcaLoadError({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { t } = useLanguage();
  if (trpcCode(error) === "NOT_FOUND") return <StatusFeedback tone="info">{errorMessage(error, t)}</StatusFeedback>;
  return (
    <StatusFeedback tone="danger" title={t("wcax.failed")} onRetry={onRetry}>
      {errorMessage(error, t)}
    </StatusFeedback>
  );
}
