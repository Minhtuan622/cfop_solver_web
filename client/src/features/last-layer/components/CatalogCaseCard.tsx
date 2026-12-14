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
  onStudy,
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
  onStudy: () => void;
}) {
  const { t } = useLanguage();
  return (
    <div
      className={cn(
        "h-full rounded-panel bg-surface-2",
        selectionMode && "cursor-pointer"
      )}
      onClick={event => {
          if (!selectionMode) return;
          if (
            (event.target as HTMLElement).closest(
              "button, a, input, label, select, textarea"
            )
          )
            return;
          onToggleSelected();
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
          <small className="text-muted max-sm:hidden">
            {catalogCase.family.toUpperCase()} · {catalogCase.group}
          </small>
          <code className="mt-1 block truncate text-sm text-muted" title={catalogCase.algorithm}>
            {catalogCase.algorithm}
          </code>
          {selectionMode ? null : (
            <Button
              type="button"
              variant="outline"
              size="plain"
              className="mt-auto self-start px-3 py-1.5 text-xs"
              onClick={onStudy}
            >
              {t("study.studyThisCase")}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
