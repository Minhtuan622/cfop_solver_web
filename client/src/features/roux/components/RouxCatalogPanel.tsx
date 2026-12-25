import type { CatalogExplorerPreviewProps } from "@/features/last-layer/components/CatalogExplorer";
import {
  FixedFamilyCatalogPanel,
  type FixedFamilyCatalogPanelProps,
} from "@/features/last-layer/components/FixedFamilyCatalogPanel";
import type { RouxCatalogCase } from "../lib/rouxCatalog";
import { RouxTopView } from "./RouxTopView";

export function RouxMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 96 96" className={className} role="img" aria-hidden="true">
      <rect x="8" y="8" width="24" height="80" rx="4" fill="#5eead4" />
      <rect x="64" y="8" width="24" height="80" rx="4" fill="#5eead4" />
      <rect x="36" y="8" width="24" height="80" rx="4" fill="#f2c144" />
      <rect
        x="8"
        y="8"
        width="80"
        height="80"
        rx="6"
        fill="none"
        stroke="#1f2937"
        strokeWidth="5"
      />
    </svg>
  );
}

function RouxPreview({ algorithm, label, caseId }: CatalogExplorerPreviewProps) {
  const mark = <RouxMark className="w-full max-w-none" />;
  return algorithm ? (
    <RouxTopView caseId={caseId ?? label} algorithm={algorithm} label={label} fallback={mark} />
  ) : (
    mark
  );
}

export function RouxCatalogPanel(props: FixedFamilyCatalogPanelProps<RouxCatalogCase>) {
  return (
    <FixedFamilyCatalogPanel
      {...props}
      renderPreview={RouxPreview}
      focusStorageKey="roux"
      catalogTitleKey="roux.catalogTitle"
      previewHintKey="roux.previewHint"
    />
  );
}
