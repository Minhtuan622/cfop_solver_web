import { Link } from "wouter";
import { BarChart3, FileUp, Timer } from "@/components/ui/Icon";
import { buttonClass } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";

export function HistoryEmptyState({
  onImportCstimer,
  onImportJson,
  importRef,
}: {
  /** Nhận focus khi mở trang từ liên kết sao lưu mà chưa có lượt nào. */
  importRef?: (node: HTMLElement | null) => void;
  onImportCstimer: () => void;
  onImportJson: () => void;
}) {
  const { t } = useLanguage();
  return (
    <section className="rounded-card bg-surface p-5 sm:p-6">
      <EmptyState
        flat
        className="py-4 max-sm:py-2"
        icon={<BarChart3 />}
        title={t("history.emptyTitle")}
        description={t("history.emptyDetail")}
        action={
          <div className="flex flex-wrap items-center justify-center gap-2">
            {/* Người mới cần đường tới đồng hồ trước; nhập file là việc của người đã có dữ liệu. */}
            <Link href="/timer" className={buttonClass("primary", "sm")}>
              <Timer className="text-base" />
              {t("nav.timer")}
            </Link>
            <div ref={importRef} tabIndex={-1} role="group" aria-label={t("history.transferMenu")} className="flex w-full flex-wrap justify-center gap-2 rounded-panel focus-visible:ring-4 focus-visible:ring-primary/20">
              <button
                type="button"
                onClick={onImportCstimer}
                className={`${buttonClass("secondary", "sm")}`}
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
            <Link href="/history?view=ao5" className={buttonClass("link", "sm")}>
              {t("history.ao5Estimate.title")}
            </Link>
          </div>
        }
      />
    </section>
  );
}
