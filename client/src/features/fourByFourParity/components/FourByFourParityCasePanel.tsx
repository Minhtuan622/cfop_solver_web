import { fourByFourParityScrambleOf } from "../lib/fourByFourParityAlg";
import { PuzzleCasePanel, type CasePracticeProps } from "@/features/case-study";
import { useLanguage } from "@/contexts/LanguageContext";
import type { FourByFourParityCatalogCase } from "../lib/fourByFourParityCatalog";

export type FourByFourParityCasePanelProps = CasePracticeProps<FourByFourParityCatalogCase> & {
  language: "vi" | "en";
};

export function FourByFourParityCasePanel(props: FourByFourParityCasePanelProps) {
  const { t } = useLanguage();
  return (
    <PuzzleCasePanel
      {...props}
      caseLabel={t("parity.caseLabel")}
      diagramLane="fourByFourParity"
      eventId="444"
      puzzle="4x4x4"
      scrambleOf={fourByFourParityScrambleOf}
      loadingLabel={t("parity.loading3d")}
    />
  );
}
