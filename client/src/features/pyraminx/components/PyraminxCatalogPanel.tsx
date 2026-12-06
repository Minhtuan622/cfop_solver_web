import type { CatalogExplorerPreviewProps } from "@/features/last-layer/components/CatalogExplorer";
import {
  FixedFamilyCatalogPanel,
  type FixedFamilyCatalogPanelProps,
} from "@/features/last-layer/components/FixedFamilyCatalogPanel";
import { CaseDiagramImage } from "@/features/last-layer/components/CaseDiagramImage";
import type { PyraminxCatalogCase } from "../lib/pyraminxCatalog";

export function PyraminxMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 96 84"
      className={className}
      role="img"
      aria-hidden="true"
    >
      <polygon points="48,4 26,42 70,42" fill="#f2c144" />
      <polygon points="4,80 26,42 48,80" fill="#3aa655" />
      <polygon points="92,80 70,42 48,80" fill="#e0463a" />
      <polygon points="26,42 70,42 48,80" fill="#2b2b2b" />
      <polygon
        points="48,4 92,80 4,80"
        fill="none"
        stroke="#1f2937"
        strokeWidth="5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function PyraminxPreview(props: CatalogExplorerPreviewProps) {
  return (
    <CaseDiagramImage
      lane="pyraminx"
      {...props}
      fallback={<PyraminxMark className="w-full max-w-none" />}
    />
  );
}

export function PyraminxCatalogPanel(props: FixedFamilyCatalogPanelProps<PyraminxCatalogCase>) {
  return (
    <FixedFamilyCatalogPanel
      {...props}
      renderPreview={PyraminxPreview}
      focusStorageKey="pyraminx"
      catalogTitleKey="pyraminx.catalogTitle"
      previewHintKey="study.previewHintPyraminx"
    />
  );
}
