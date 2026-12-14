import { useLanguage } from "@/contexts/LanguageContext";
import { CatalogExplorer } from "./CatalogExplorer";
import { PracticeGroupPreview } from "./PracticeGroupPreview";
import { CaseDiagramImage } from "./CaseDiagramImage";
import { CubeAlgorithmReplay } from "@/components/common/CubeAlgorithmReplay";
import { invertAlgorithm } from "@/lib/fastCube";
import type { LastLayerCatalogCase } from "@/lib/solverRuntime";
import type { ComponentType } from "react";
import type { CatalogExplorerPreviewProps } from "./CatalogExplorer";

type Family = "all" | "zbll" | "1lll";
type Props = {
  catalog: LastLayerCatalogCase[];
  family: Family;
  selectedCase: LastLayerCatalogCase | null;
  masteredKeys: Set<string>;
  onFamily: (family: Family) => void;
  onSelect: (catalogCase: LastLayerCatalogCase) => void;
  onMasteredChange?: (keys: Set<string>) => void;
  standalone?: boolean;
};

function LastLayerDiagramPreview(props: CatalogExplorerPreviewProps) {
  return (
    <CaseDiagramImage
      lane="lastLayer"
      {...props}
      state={`lastLayer:${props.caseId ?? props.label}`}
      fallback={<PracticeGroupPreview {...props} />}
    />
  );
}

const LastLayerPreview: ComponentType<CatalogExplorerPreviewProps> =
  LastLayerDiagramPreview;

function LastLayerReplayPreview({
  algorithm,
  replayToken,
}: CatalogExplorerPreviewProps) {
  const { language } = useLanguage();
  const setup = algorithm ? invertAlgorithm(algorithm) : "";
  return (
    <div className="h-72 w-full overflow-hidden rounded-xl bg-surface">
      <CubeAlgorithmReplay
        eventId="333"
        puzzle="3x3x3"
        scramble={setup}
        algorithm={algorithm ?? ""}
        language={language}
        replayToken={replayToken}
      />
    </div>
  );
}

export function LastLayerExplorer({
  catalog,
  family,
  selectedCase,
  masteredKeys,
  onFamily,
  onSelect,
  onMasteredChange,
  standalone,
}: Props) {
  const { t } = useLanguage();
  return (
    <CatalogExplorer
      catalog={catalog}
      family={family}
      selectedCase={selectedCase}
      masteredKeys={masteredKeys}
      onFamily={family => onFamily(family as Family)}
      onSelect={item => onSelect(item as LastLayerCatalogCase)}
      onMasteredChange={onMasteredChange}
      renderPreview={LastLayerPreview}
      focusStorageKey="lastLayer"
      standalone={standalone}
      dialogPreview={LastLayerReplayPreview}
      dialogReplayLabel={t("study.replayAlgorithm")}
      catalogTitle={t("study.catalogTitle")}
      previewHint={t("study.previewHintReplay")}
    />
  );
}
