import { LoadingNote, StatusFeedback } from "@/components/ui/StudioFeedback";
import { useLanguage } from "@/contexts/LanguageContext";

export function BldCatalogNotice({ loading, failed, onRetry }: { loading: boolean; failed: boolean; onRetry: () => void }) {
  const { t } = useLanguage();
  if (failed)
    return (
      <StatusFeedback tone="danger" onRetry={onRetry} className="mb-3">
        {t("study.bldLoadError")}
      </StatusFeedback>
    );
  return loading ? <LoadingNote className="mb-3">{t("study.bldLoading")}</LoadingNote> : null;
}
