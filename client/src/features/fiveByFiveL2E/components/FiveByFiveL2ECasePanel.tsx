import { fiveByFiveL2EScrambleOf } from "../lib/l2eAlg";
import { PuzzleCasePanel, type CasePracticeProps } from "@/features/case-study";
import { useLanguage } from "@/contexts/LanguageContext";
import type { FiveByFiveL2ECatalogCase } from "../lib/l2eCatalog";

export type FiveByFiveL2ECasePanelProps = CasePracticeProps<FiveByFiveL2ECatalogCase> & {
  language: "vi" | "en";
};

export function FiveByFiveL2ECasePanel(props: FiveByFiveL2ECasePanelProps) {
  const { t } = useLanguage();
  return (
    <PuzzleCasePanel
      {...props}
      caseLabel={t("l2e.caseLabel")}
      diagramLane="fiveByFiveL2E"
      eventId="555"
      puzzle="5x5x5"
      scrambleOf={fiveByFiveL2EScrambleOf}
      loadingLabel={t("l2e.loading3d")}
    />
  );
}
