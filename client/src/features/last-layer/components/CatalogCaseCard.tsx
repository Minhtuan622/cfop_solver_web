import type { ComponentType } from "react";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Checkbox";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
import type {
  CatalogExplorerCase,
  CatalogExplorerPreviewProps,
} from "../lib/catalogExplorerTypes";

export function CatalogCaseCard({
  catalogCase,
  mastered,
  active,
  selected,
  selectionMode,
  Preview,
  replayToken,
  onToggleSelected,
  onPreview,
  onPractice,
}: {
  catalogCase: CatalogExplorerCase;
  mastered: boolean;
  active: boolean;
  selected: boolean;
  selectionMode: boolean;
  Preview: ComponentType<CatalogExplorerPreviewProps>;
  replayToken: number;
  onToggleSelected: () => void;
  onPreview: () => void;
  /** Vào luyện thẳng từ danh sách, không phải mở hộp xem trước. */
  onPractice?: () => void;
}) {
  const { t } = useLanguage();
  return (
    <div
      className={cn(
        "h-full cursor-pointer rounded-panel bg-surface-2 transition-colors hover:bg-surface-3"
      )}
      onClick={event => {
          if (
            (event.target as HTMLElement).closest(
              "button, a, input, label, select, textarea"
            )
          )
            return;
          // Ảnh case đã là nút "Xem trước" cho bàn phím và trình đọc màn hình.
          if ((event.target as HTMLElement).closest("[role=button]")) return;
          if (selectionMode) onToggleSelected();
          else onPreview();
        }}
    >
      <div className="flex gap-4 p-4">
        <div className="w-20 shrink-0 [&>div]:max-w-20!">
          <Preview
            state={catalogCase.state}
            label={catalogCase.id}
            caseId={catalogCase.id}
            compact
            family={catalogCase.family}
            algorithm={catalogCase.algorithm}
            replayToken={replayToken}
            onClick={onPreview}
          />
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex items-start justify-between gap-2">
            <strong className="min-w-0 truncate">{catalogCase.name ?? catalogCase.id}</strong>
            <div className="flex shrink-0 items-center gap-2">
              {selectionMode ? (
                <Checkbox
                  checked={selected}
                  onChange={onToggleSelected}
                  ariaLabel={`${t("study.bulkSelect")} ${catalogCase.id}`}
                />
              ) : null}
              {mastered ? (
                <span
                  className={
                    active
                      ? "inline-flex items-center rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-on-primary"
                      : "inline-flex items-center rounded-full bg-success px-2 py-0.5 text-xs font-semibold text-on-success"
                  }
                >
                  ✓
                </span>
              ) : null}
            </div>
          </div>
          {/* "PLL · pll" không thêm thông tin gì so với tiêu đề nhóm ngay phía trên. */}
          {catalogCase.group.toLowerCase() === catalogCase.family.toLowerCase() ? null : (
            <small className="text-muted max-sm:hidden">
              {catalogCase.family.toUpperCase()} · {catalogCase.group}
            </small>
          )}
          <code className="mt-1 line-clamp-2 break-words text-sm text-muted" title={catalogCase.algorithm}>
            {catalogCase.algorithm}
          </code>
          {onPractice && !selectionMode ? (
            <Button type="button" variant="secondary" size="sm" className="mt-2 self-start" onClick={onPractice}>
              {t("study.practiceNow")}
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
