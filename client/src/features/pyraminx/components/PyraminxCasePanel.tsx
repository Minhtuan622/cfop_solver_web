import { invertPyraminxAlgorithm } from "../lib/pyraminxAlg";
import { PuzzleCasePanel, type CasePracticeProps } from "@/features/case-study";
import { useLanguage } from "@/contexts/LanguageContext";
import type { PyraminxCatalogCase } from "../lib/pyraminxCatalog";

export type PyraminxCasePanelProps = CasePracticeProps<PyraminxCatalogCase> & {
  language: "vi" | "en";
};

export function PyraminxCasePanel(props: PyraminxCasePanelProps) {
  const { t } = useLanguage();
  return (
    <PuzzleCasePanel
      {...props}
      caseLabel={t("pyraminx.caseLabel")}
      diagramLane="pyraminx"
      eventId="pyram"
      puzzle="pyraminx"
      scrambleOf={invertPyraminxAlgorithm}
      loadingLabel={t("pyraminx.loading3d")}
    />
  );
}
