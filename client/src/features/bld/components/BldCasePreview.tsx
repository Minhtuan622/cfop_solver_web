import { CaseDiagramImage } from "@/features/last-layer/components/CaseDiagramImage";
import type { CatalogExplorerPreviewProps } from "@/features/last-layer/components/CatalogExplorer";

const SOLVED =
  "U".repeat(9) + "R".repeat(9) + "F".repeat(9) + "D".repeat(9) + "L".repeat(9) + "B".repeat(9);

export function BldCasePreview({ state, label, compact, onClick }: CatalogExplorerPreviewProps) {
  const safe = state.length === 54 && /^[URFDLB]+$/.test(state) ? state : SOLVED;
  return <CaseDiagramImage state={safe} family="bld" label={label} compact={compact} onClick={onClick} />;
}
