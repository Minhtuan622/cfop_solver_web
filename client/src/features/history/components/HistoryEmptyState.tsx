import { BarChart3, FileUp } from "@/components/ui/Icon";
import { buttonClass } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";

export function HistoryEmptyState({
  onImportCstimer,
  onImportJson,
}: {
  onImportCstimer: () => void;
  onImportJson: () => void;
}) {
  const { t } = useLanguage();
  return (
    <section className="rounded-card bg-surface p-5 sm:p-6">
      <EmptyState
        flat
        icon={<BarChart3 />}
        title={t("history.emptyTitle")}
        description={t("history.emptyDetail")}
        action={
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={onImportCstimer}
              className={`${buttonClass("primary", "sm")}`}
            >
              <FileUp className="text-base" />
              {t("history.importCstimer")}
            </button>
            <button
              type="button"
              onClick={onImportJson}
              className={`${buttonClass("secondary", "sm")}`}
            >
              <FileUp className="text-base" />
              {t("history.importJson")}
            </button>
          </div>
        }
      />
    </section>
  );
}
