import type { ComponentType } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import type {
  CatalogExplorerPreviewProps,
  CatalogGroupEntry,
} from "../lib/catalogExplorerTypes";

export function CatalogGroupGrid({
  groups,
  Preview,
  onOpenGroup,
}: {
  groups: CatalogGroupEntry[];
  Preview: ComponentType<CatalogExplorerPreviewProps>;
  onOpenGroup: (name: string) => void;
}) {
  const { t } = useLanguage();
  return (
    <div className="mt-3 grid grid-cols-3 gap-2 sm:mt-1 sm:grid-cols-2 sm:gap-3 md:grid-cols-3 lg:grid-cols-4">
      {groups.map(entry => {
        const percent = entry.total
          ? Math.round((entry.mastered / entry.total) * 100)
          : 0;
        return (
          <div key={entry.name}>
            <button
              type="button"
              onClick={() => onOpenGroup(entry.name)}
              className="h-full w-full rounded-panel bg-surface-2 px-2 py-3 text-left transition hover:bg-surface-3 sm:px-4 sm:py-3"
            >
              <div className="flex items-center gap-2 max-sm:flex-col max-sm:gap-1 max-sm:text-center">
                <div className="w-full shrink-0 sm:w-14 sm:[&>div]:max-w-14!">
                  <Preview
                    state={entry.previewState}
                    label={entry.name}
                    caseId={entry.items[0]?.id}
                    compact
                    family={entry.family}
                  />
                </div>
                <span className="grow min-w-0 max-sm:w-full">
                  <strong className="block truncate">{entry.name}</strong>
                  <small className="text-muted">
                    {entry.meta ? `${entry.meta} · ` : ""}
                    {entry.mastered}/{entry.total}
                  </small>
                </span>
              </div>
              <span className="bg-surface-3 mt-2 block h-1.5 max-sm:hidden w-full overflow-hidden rounded-full">
                <span
                  className="h-full rounded-full bg-primary transition-[width]"
                  style={{ width: `${percent}%` }}
                />
              </span>
            </button>
          </div>
        );
      })}
      {groups.length ? null : (
        <p className="text-sm text-muted mb-0">
          {t("study.noCasesMatch")}
        </p>
      )}
    </div>
  );
}
