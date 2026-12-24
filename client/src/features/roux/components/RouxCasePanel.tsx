import { invertAlgorithm } from "@/lib/fastCube";
import { PuzzleCasePanel, type CasePracticeProps } from "@/features/case-study";
import { useLanguage } from "@/contexts/LanguageContext";
import type { RouxCatalogCase } from "../lib/rouxCatalog";
import { RouxTopView } from "./RouxTopView";

export type RouxCasePanelProps = CasePracticeProps<RouxCatalogCase> & {
  language: "vi" | "en";
};

export function RouxCasePanel(props: RouxCasePanelProps) {
  const { t } = useLanguage();
  return (
    <PuzzleCasePanel
      {...props}
      caseLabel={t("roux.caseLabel")}
      eventId="333"
      puzzle="3x3x3"
      scrambleOf={invertAlgorithm}
      loadingLabel={t("roux.loading3d")}
      smallPicture={activeCase => <RouxTopView algorithm={activeCase.algorithm} label={activeCase.name} fallback={null} />}
    />
  );
}
