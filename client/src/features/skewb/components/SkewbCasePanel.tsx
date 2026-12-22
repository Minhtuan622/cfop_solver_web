import { invertAlgorithm } from "@/lib/fastCube";
import { PuzzleCasePanel, type CasePracticeProps } from "@/features/case-study";
import { useLanguage } from "@/contexts/LanguageContext";
import { toPlayerSkewb } from "../lib/skewbAlg";
import type { SkewbCatalogCase } from "../lib/skewbCatalog";

export type SkewbCasePanelProps = CasePracticeProps<SkewbCatalogCase> & {
  language: "vi" | "en";
};

export function SkewbCasePanel(props: SkewbCasePanelProps) {
  const { t } = useLanguage();
  return (
    <PuzzleCasePanel
      {...props}
      caseLabel={t("skewb.caseLabel")}
      eventId="skewb"
      puzzle="skewb"
      scrambleOf={invertAlgorithm}
      playerNotation={toPlayerSkewb}
      loadingLabel={t("skewb.loading3d")}
    />
  );
}
