import type { CatalogExplorerPreviewProps } from "@/features/last-layer/components/CatalogExplorer";
import {
  FixedFamilyCatalogPanel,
  type FixedFamilyCatalogPanelProps,
} from "@/features/last-layer/components/FixedFamilyCatalogPanel";
import { CaseDiagramImage } from "@/features/last-layer/components/CaseDiagramImage";
import type { Fto2LookL3tCatalogCase } from "../lib/l2tCatalog";

export function Fto2LookL3tMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 96 96"
      className={className}
      role="img"
      aria-hidden="true"
    >
      <polygon
        points="48,6 82,40 48,50 14,40"
        fill="#f5f5f0"
        stroke="#1f2937"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <polygon
        points="48,90 82,52 48,62 14,52"
        fill="#e9e9e4"
        stroke="#1f2937"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <polygon
        points="48,44 60,46 48,58 36,46"
        fill="#f2c144"
        stroke="#1f2937"
        strokeWidth="3"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function L2tPreview(props: CatalogExplorerPreviewProps) {
  return (
    <CaseDiagramImage
      lane="fto2LookL3t"
      {...props}
      fallback={<Fto2LookL3tMark className="w-full max-w-none" />}
    />
  );
}

export function Fto2LookL3tCatalogPanel(props: FixedFamilyCatalogPanelProps<Fto2LookL3tCatalogCase>) {
  return (
    <FixedFamilyCatalogPanel
      {...props}
      family="l3t2"
      renderPreview={L2tPreview}
      catalogTitleKey="l2t.catalogTitle"
      previewHintKey="study.previewHintL3T2"
    />
  );
}
