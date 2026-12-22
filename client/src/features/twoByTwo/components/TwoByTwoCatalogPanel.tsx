import { useLanguage } from "@/contexts/LanguageContext";
import { CaseDiagramImage } from "@/features/last-layer/components/CaseDiagramImage";
import { CubeAlgorithmReplay } from "@/components/common/CubeAlgorithmReplay";
import { invertAlgorithm } from "@/lib/fastCube";
import type { CatalogExplorerPreviewProps } from "@/features/last-layer/components/CatalogExplorer";
import {
  FixedFamilyCatalogPanel,
  type FixedFamilyCatalogPanelProps,
} from "@/features/last-layer/components/FixedFamilyCatalogPanel";
import type { TwoByTwoCatalogCase } from "../lib/twoByTwoCatalog";

function TwoByTwoNetPreview(props: CatalogExplorerPreviewProps) {
  return (
    <CaseDiagramImage
      lane="twoByTwo"
      {...props}
      state={`twoByTwo:${props.caseId ?? props.label}`}
      facelets={props.state}
    />
  );
}

function TwoByTwoReplayPreview({
  algorithm,
  replayToken,
}: CatalogExplorerPreviewProps) {
  const { language } = useLanguage();
  const setup = algorithm ? invertAlgorithm(algorithm) : "";
  return (
    <div className="h-72 w-full overflow-hidden rounded-xl bg-surface">
      <CubeAlgorithmReplay
        eventId="222"
        puzzle="2x2x2"
        scramble={setup}
        algorithm={algorithm ?? ""}
        language={language}
        replayToken={replayToken}
      />
    </div>
  );
}

export function TwoByTwoCatalogPanel(props: FixedFamilyCatalogPanelProps<TwoByTwoCatalogCase>) {
  return (
    <FixedFamilyCatalogPanel
      {...props}
      renderPreview={TwoByTwoNetPreview}
      focusStorageKey="twoByTwo"
      dialogPreview={TwoByTwoReplayPreview}
      catalogTitleKey="twoByTwo.catalogTitle"
      previewHintKey="study.previewHintReplay"
    />
  );
}
