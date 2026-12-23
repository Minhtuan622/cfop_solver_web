import { invertAlgorithm } from "@/lib/fastCube";
import { PuzzleCasePanel, type CasePracticeProps } from "@/features/case-study";
import { useLanguage } from "@/contexts/LanguageContext";
import { toPlayerSkewb } from "../lib/skewbAlg";
import type { SkewbCatalogCase } from "../lib/skewbCatalog";
import { SkewbNotationNote } from "./SkewbNotationNote";

export type SkewbCasePanelProps = CasePracticeProps<SkewbCatalogCase> & {
  language: "vi" | "en";
};

export function SkewbCasePanel(props: SkewbCasePanelProps) {
  const { t } = useLanguage();
  return (
    <div className="space-y-3">
      <PuzzleCasePanel
        {...props}
        caseLabel={t("skewb.caseLabel")}
        diagramLane="skewb"
        eventId="skewb"
        puzzle="skewb"
        scrambleOf={invertAlgorithm}
        playerNotation={toPlayerSkewb}
        loadingLabel={t("skewb.loading3d")}
      />
      {props.activeCase ? <SkewbNotationNote /> : null}
    </div>
  );
}
