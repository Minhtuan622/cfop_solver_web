import { PuzzleCasePanel, type CasePracticeProps } from "@/features/case-study";
import { useLanguage } from "@/contexts/LanguageContext";
import type { RouxCatalogCase } from "../lib/rouxCatalog";
import { rouxSetup } from "../lib/rouxData";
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
      scrambleOf={algorithm => rouxSetup(props.activeCase?.id ?? "", algorithm)}
      loadingLabel={t("roux.loading3d")}
      smallPicture={activeCase => <RouxTopView caseId={activeCase.id} algorithm={activeCase.algorithm} label={activeCase.name} fallback={null} />}
    />
  );
}
