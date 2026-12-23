import { invertSquareOneAlgorithm } from "../lib/squareOneAlg";
import { PuzzleCasePanel, type CasePracticeProps } from "@/features/case-study";
import { isSquareOneSetupLegal } from "@/lib/squareOneModel";
import { useLanguage } from "@/contexts/LanguageContext";
import type { SquareOneCatalogCase } from "../lib/squareOneCatalog";

export type SquareOneCasePanelProps = CasePracticeProps<SquareOneCatalogCase> & {
  language: "vi" | "en";
};

export function SquareOneCasePanel(props: SquareOneCasePanelProps) {
  const { t } = useLanguage();
  return (
    <PuzzleCasePanel
      {...props}
      caseLabel={t("sq1.caseLabel")}
      diagramLane="squareOne"
      eventId="sq1"
      puzzle="square1"
      scrambleOf={invertSquareOneAlgorithm}
      loadingLabel={t("sq1.loading2d")}
      // A few cases start from a shifted layer and cannot be drawn on the
      // 3D model; they keep the flat diagram.
      previewProps={scramble => ({
        model3d: isSquareOneSetupLegal(scramble),
        frameClassName: "relative h-80 w-full overflow-hidden rounded-xl bg-surface-2 max-sm:h-36",
      })}
    />
  );
}
