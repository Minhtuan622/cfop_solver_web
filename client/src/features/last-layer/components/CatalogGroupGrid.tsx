import type { ComponentType } from "react";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { useLanguage } from "@/contexts/LanguageContext";
import type {
  CatalogExplorerPreviewProps,
  CatalogGroupEntry,
} from "../lib/catalogExplorerTypes";

export function CatalogGroupGrid({
  groups,
  Preview,
  onOpenGroup,
  groupLabel = name => name,
}: {
  groups: CatalogGroupEntry[];
  Preview: ComponentType<CatalogExplorerPreviewProps>;
  onOpenGroup: (name: string) => void;
  /** Tên hiển thị của nhóm (mặc định là chính tên nhóm). */
  groupLabel?: (name: string, family?: string) => string;
}) {
  const { t } = useLanguage();
  // Tên nhóm ngắn (01, 02, T, U...) thì xếp được ô nhỏ, nhiều cột.
  const short = groups.every(entry => groupLabel(entry.name, entry.family).length <= 4);
  return (
    <div className={`mt-3 grid gap-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 ${short ? "grid-cols-4" : "grid-cols-3"}`}>
      {groups.map(entry => {
        const percent = entry.total
          ? Math.round((entry.mastered / entry.total) * 100)
          : 0;
        return (
          <div key={entry.name}>
            <button
              type="button"
              onClick={() => onOpenGroup(entry.name)}
              className="flex h-full w-full flex-col items-center gap-1 rounded-panel bg-surface-2 px-1.5 py-2 text-center transition hover:bg-surface-3 sm:px-2 sm:py-3"
            >
              <span className="block w-full max-w-24">
                <Preview
                  state={entry.previewState}
                  label={entry.name}
                  caseId={entry.items[0]?.id}
                  algorithm={entry.items[0]?.algorithm}
                  compact
                  family={entry.family}
                />
              </span>
              <strong className="line-clamp-2 w-full break-words leading-tight">{groupLabel(entry.name, entry.family)}</strong>
              <small className="text-muted">
                {entry.meta ? `${entry.meta} · ` : ""}
                {entry.mastered}/{entry.total}
              </small>
              {entry.mastered ? <ProgressBar value={percent} animated className="w-full" /> : null}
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
