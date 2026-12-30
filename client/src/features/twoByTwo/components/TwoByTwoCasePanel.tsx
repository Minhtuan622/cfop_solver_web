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
import { STACKED_STUDY_QUERY, useMediaQuery } from "@/lib/useMediaQuery";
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
  const stacked = useMediaQuery(STACKED_STUDY_QUERY);
  if (!activeCase) return <CasePracticeEmpty />;

  const diagram = <CaseDiagramImage state={activeCase.state} caseId={activeCase.id} family={activeCase.family} label={activeCase.id} />;
  // Một cột, xem 2D: hình nhỏ cạnh tên, nút 3D/2D xuống dưới đồng hồ, giống 3×3.
  const small = stacked && view === "2d";

  return (
    <CasePracticePanel
      {...practice}
      activeCase={activeCase}
      caseLabel={t("twoByTwo.caseLabel")}
      caseScramble={{ eventId: "222", scramble: invertAlgorithm(activeCase.algorithm) }}
      thumbnail={small ? diagram : undefined}
      previewFooter={small ? <PreviewViewToggle className="mt-0" value={view} onChange={onViewChange} language={language} /> : undefined}
      preview={small ? null :
        <div className="flex flex-col max-md:flex-row max-md:items-center max-md:gap-2">
          {view === "2d" ? (
            <div className="min-w-0 flex-1 rounded-xl bg-surface-2 p-4 text-center">
              {diagram}
            </div>
          ) : (
            <LazyPuzzlePreview
              frameClassName="relative h-56 min-w-0 flex-1 overflow-hidden rounded-xl bg-surface-2 max-sm:h-36 short:h-44 md:flex-none"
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
