import { CaseDiagramImage } from "@/features/last-layer/components/CaseDiagramImage";
import { invertAlgorithm } from "@/lib/fastCube";
import {
  CasePracticeEmpty,
  CasePracticePanel,
  LazyPuzzlePreview,
  type CasePracticeProps,
} from "@/features/case-study";
import { useLanguage } from "@/contexts/LanguageContext";
import { PreviewViewToggle } from "@/features/puzzle-3d/components/PreviewViewToggle";
import type { TwoByTwoCatalogCase } from "../lib/twoByTwoCatalog";

export type TwoByTwoCasePanelProps = CasePracticeProps<TwoByTwoCatalogCase> & {
  view: "2d" | "3d";
  onViewChange: (view: "2d" | "3d") => void;
  language: "vi" | "en";
};

export function TwoByTwoCasePanel({
  view,
  onViewChange,
  language,
  ...practice
}: TwoByTwoCasePanelProps) {
  const { t } = useLanguage();
  const { activeCase } = practice;
  if (!activeCase) return <CasePracticeEmpty />;

  return (
    <CasePracticePanel
      {...practice}
      activeCase={activeCase}
      caseLabel={t("twoByTwo.caseLabel")}
      caseScramble={{ eventId: "222", scramble: invertAlgorithm(activeCase.algorithm) }}
      preview={
        <div className="flex flex-col max-md:flex-row max-md:items-center max-md:gap-2">
          {view === "2d" ? (
            <div className="min-w-0 flex-1 rounded-xl bg-surface-2 p-4 text-center">
              <CaseDiagramImage state={activeCase.state} caseId={activeCase.id} family={activeCase.family} label={activeCase.id} />
            </div>
          ) : (
            <LazyPuzzlePreview
              frameClassName="relative min-w-0 flex-1 overflow-hidden rounded-xl bg-surface-2 max-sm:h-48"
              eventId="222"
              puzzle="2x2x2"
              scramble={invertAlgorithm(activeCase.algorithm)}
              language={language}
              loadingLabel={t("twoByTwo.loading3d")}
              only3d
            />
          )}
          <PreviewViewToggle value={view} onChange={onViewChange} language={language} sideOnPhone />
        </div>
      }
    />
  );
}
