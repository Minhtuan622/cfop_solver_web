import { cubeStateSvg } from "@/features/last-layer/lib/caseDiagram";
import { useLanguage } from "@/contexts/LanguageContext";
import type { CatalogExplorerPreviewProps } from "@/features/last-layer/components/CatalogExplorer";
import { useCallback, useMemo, type KeyboardEvent } from "react";

const SOLVED =
  "U".repeat(9) + "R".repeat(9) + "F".repeat(9) + "D".repeat(9) + "L".repeat(9) + "B".repeat(9);

export function BldCasePreview({
  state,
  label,
  compact = false,
  onClick,
}: CatalogExplorerPreviewProps) {
  const { t } = useLanguage();
  const safe = state.length === 54 && /^[URFDLB]+$/.test(state) ? state : SOLVED;
  const src = useMemo(
    () =>
      `data:image/svg+xml;utf8,${encodeURIComponent(cubeStateSvg(safe, 3, ["UFR", "DBL"]))}`,
    [safe],
  );
  const interactive = Boolean(onClick);
  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (!onClick || (event.key !== "Enter" && event.key !== " ")) return;
      event.preventDefault();
      onClick();
    },
    [onClick],
  );

  return (
    <div
      aria-label={t("study.previewOf", { label })}
      role={interactive ? "button" : "img"}
      tabIndex={interactive ? 0 : undefined}
      onClick={onClick}
      onKeyDown={handleKeyDown}
      title={interactive ? t("study.enlargePreview", { label }) : undefined}
      className={interactive ? "w-full cursor-pointer" : "w-full"}
      style={{ maxWidth: compact ? "7rem" : "min(22rem, 100%)" }}
    >
      <img
        src={src}
        alt=""
        draggable={false}
        className="h-auto w-full select-none rounded-2xl"
      />
    </div>
  );
}
