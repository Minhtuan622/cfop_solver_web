import { useRestoreFocus } from "@/features/case-study/useRestoreFocus";
import { PreviewViewToggle } from "@/features/puzzle-3d/components/PreviewViewToggle";
import { Check, Dices, Eye, EyeOff } from "@/components/ui/Icon";
import { Spinner } from "@/components/ui/Spinner";
import { PHONE_QUERY, STACKED_STUDY_QUERY, useMediaQuery } from "@/lib/useMediaQuery";
import { LazyPuzzle3DCanvas } from "@/components/common/LazyPuzzle3DCanvas";
import { CaseDiagramImage } from "./CaseDiagramImage";
import {
  SolveTimer,
  type TimerCompletion,
} from "@/components/common/SolveTimer";
import { CaseOptionsMenu } from "@/features/case-study/components/CaseOptionsMenu";
import { useStudyShortcuts } from "@/features/case-study/gradeSupport";
import { GradeButtons } from "@/features/case-study/components/GradeButtons";
import type { CaseStudyRecord } from "@/lib/caseStudy";
import { CaseStatsLine } from "@/features/case-study/components/CaseStatsLine";
import { AlgorithmBlock } from "@/features/case-study/components/AlgorithmBlock";
import { useLanguage } from "@/contexts/LanguageContext";
import { formatTimerReadout } from "@/lib/solveHistory";
import type { LastLayerCatalogCase } from "@/lib/solverRuntime";
import { invertAlgorithm } from "@/lib/fastCube";
import { Button } from "@/components/ui/Button";
import { CaseScrambleRow } from "@/features/case-study";
import { SHORT_SPLIT } from "@/features/case-study/components/shortSplit";
import type { TimerEventId } from "@/lib/timerEvents";

export type StudyCasePanelProps = {
  scrambleEvent?: TimerEventId;
  activeCase: LastLayerCatalogCase | null;
  loading: boolean;
  mastered: boolean;
  /** Bản ghi ôn của case đang xem: số liệu và hạn kế tiếp trên nút chấm. */
  record?: CaseStudyRecord;
  view: "2d" | "3d";
  onViewChange: (view: "2d" | "3d") => void;
  showAlgorithm: boolean;
  onToggleAlgorithm: () => void;
  onToggleMastered: () => void;
  lastElapsed: number | null;
  onTimerComplete: (completion: TimerCompletion) => void;
  timerVersion: number;
  onGrade: (grade: "again" | "hard" | "good" | "easy") => void;
  onChooseNext: () => void;
  canChooseNext: boolean;
};

export function StudyCasePanel({
  activeCase,
  loading,
  mastered,
  view,
  onViewChange,
  showAlgorithm,
  onToggleAlgorithm,
  onToggleMastered,
  record,
  lastElapsed,
  onTimerComplete,
  timerVersion,
  onGrade,
  onChooseNext,
  canChooseNext,
  scrambleEvent = "333",
}: StudyCasePanelProps) {
  const { t, language } = useLanguage();
  const phone = useMediaQuery(PHONE_QUERY);
  const stacked = useMediaQuery(STACKED_STUDY_QUERY);
  const cardRef = useRestoreFocus<HTMLElement>(`${activeCase?.id}:${lastElapsed === null}`);
  const onModeChange = useStudyShortcuts({ canGrade: lastElapsed !== null, onGrade, onToggleAlgorithm, onChooseNext });

  if (!activeCase) {
    return (
      <section className="h-full rounded-card bg-surface">
        <div className="p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <p className="mb-1 text-sm font-semibold text-muted">
            {t("study.queueLabel")}
          </p>
            <CaseOptionsMenu />
          </div>
          <h2 className="text-base font-semibold tracking-tight text-ink">
            {loading ? t("study.loadingCases") : t("study.emptyCases")}
          </h2>
          {loading ? (
            <p
              className="mt-4 flex items-center gap-2 text-sm text-muted"
              role="status"
            >
              <Spinner />
              {t("study.loadingCatalog")}
            </p>
          ) : null}
        </div>
      </section>
    );
  }

  return (
    <section
      ref={cardRef}
      tabIndex={-1}
      className={`h-full rounded-card bg-surface ${SHORT_SPLIT.card}`}
      aria-label={t("study.caseLabel")}
    >
      <div className={`flex items-center justify-between gap-3 px-4 py-3 sm:flex-wrap sm:px-6 sm:py-4 ${SHORT_SPLIT.header}`}>
        {stacked && view === "2d" ? (
          <div className="w-24 shrink-0 sm:w-32">
            <CaseDiagramImage state={activeCase.state} caseId={activeCase.id} family={activeCase.family} label={activeCase.id} />
          </div>
        ) : null}
        <div className="min-w-0 flex-1">
          <p className="mb-1 text-xs font-semibold text-muted max-sm:hidden short:hidden">
            {t("study.caseLabel")}
          </p>
          <h2 className="text-base font-semibold tracking-tight text-ink lg:text-xl">
            {"name" in activeCase && typeof activeCase.name === "string"
              ? activeCase.name
              : `${activeCase.family.toUpperCase()} · ${activeCase.group} · ${activeCase.id}`}
          </h2>
          <CaseStatsLine record={record} />
        </div>
        <div className="flex items-center gap-2">
          <span
            className={
              mastered
                ? "inline-flex items-center whitespace-nowrap rounded-full bg-success px-2.5 py-1 text-xs font-semibold text-on-success"
                : "inline-flex items-center whitespace-nowrap rounded-full bg-surface-3 px-2.5 py-1 text-xs font-semibold text-ink"
            }
          >
            {mastered ? t("study.mastered") : t("study.learning")}
          </span>
          {!phone ? (
            <Button
              type="button"
              variant="secondary"
              size="plain"
              className="px-3 py-1.5 text-xs max-sm:hidden short:hidden"
              onClick={onChooseNext}
              disabled={!canChooseNext}
            >
              <Dices className="text-base" />
              {t("study.chooseNext")}
            </Button>
          ) : null}
          <CaseOptionsMenu mastered={mastered} onChooseNext={onChooseNext} onToggleMastered={onToggleMastered} />
        </div>
      </div>

      <div className={`p-4 pt-0 sm:p-6 ${SHORT_SPLIT.body}`}>
        <div className={`grid grid-cols-12 gap-4 sm:gap-6 ${SHORT_SPLIT.body}`}>
          {/* Điện thoại, xem 2D: xáo và đồng hồ lên trước, nút 3D/2D và công thức xuống dưới. */}
          <div className={`col-span-12 lg:col-span-6 ${stacked && view === "2d" ? "contents" : ""} ${SHORT_SPLIT.main}`}>
            {stacked ? null : (
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <PreviewViewToggle className="mt-0 self-auto" value={view} onChange={onViewChange} language={language} />
              </div>
            )}

            {view === "2d" ? (
              stacked ? null : (
              <div className="rounded-xl bg-surface-2 p-4 text-center">
                <div className="mx-auto max-sm:max-w-56 short:max-w-40">
                  <CaseDiagramImage
                    state={activeCase.state}
                    caseId={activeCase.id}
                    family={activeCase.family}
                    label={activeCase.id}
                    className="mx-auto max-w-xs"
                  />
                </div>
              </div>
              )
            ) : (
              <div className="relative h-64 w-full overflow-hidden rounded-xl bg-surface-2 max-sm:h-40 short:h-44">
                <LazyPuzzle3DCanvas
                  fallback={
                    <div className="flex h-64 items-center justify-center text-sm text-muted max-sm:h-40 short:h-44">
                      {t("twoByTwo.loading3d")}
                    </div>
                  }
                  eventId="333"
                  puzzle="3x3x3"
                  scramble={invertAlgorithm(activeCase.algorithm)}
                  language={language}
                  only3d
                />
              </div>
            )}

            <div className={stacked && view === "2d" ? "order-last col-span-12" : undefined}>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 sm:justify-start max-lg:data-[below]:mt-0" data-below={stacked && view === "2d" ? "" : undefined}>
              {stacked ? <PreviewViewToggle className="mt-0 self-auto" value={view} onChange={onViewChange} language={language} /> : null}
              <Button
                type="button"
                variant="secondary"
                size="plain"
                className="px-3 py-1.5 text-xs"
                onClick={onToggleAlgorithm}
              >
                {showAlgorithm ? (
                  <EyeOff className="text-base" />
                ) : (
                  <Eye className="text-base" />
                )}
                {showAlgorithm
                  ? t("study.hideAlgorithm")
                  : t("study.showAlgorithm")}
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="plain"
                className="px-3 py-1.5 text-xs max-sm:hidden"
                onClick={onToggleMastered}
              >
                <Check className="text-base" />
                {mastered ? t("study.unmarkMastered") : t("study.markMastered")}
              </Button>
            </div>

            {showAlgorithm ? (
              <AlgorithmBlock key={activeCase.algorithm} algorithm={activeCase.algorithm} className="mt-4" />
            ) : null}
            </div>
            <div className={stacked && view === "2d" ? "col-span-12" : undefined}>
              <CaseScrambleRow
                eventId={scrambleEvent}
                scramble={invertAlgorithm(activeCase.algorithm)}
              />
            </div>
          </div>

          <div className={`col-span-12 lg:col-span-6 ${SHORT_SPLIT.timer}`}>
            <div className="rounded-card bg-surface-2">
              <div className="p-4 max-sm:py-2 sm:p-6 lg:text-center">
                <SolveTimer
                  key={timerVersion}
                  onComplete={onTimerComplete}
                  onModeChange={onModeChange}
                  soundEnabled={false}
                  inspectionEnabled={false}
                  compact
                />

                <div className="mt-4">
                  <p className={lastElapsed === null ? "sr-only" : "mb-2 text-sm text-muted"} aria-live="polite">
                    {lastElapsed === null ? "" : `${t("study.result")} · ${formatTimerReadout(lastElapsed)}`}
                  </p>
                  {lastElapsed !== null ? <GradeButtons intervalDays={record?.intervalDays ?? 0} onGrade={onGrade} /> : null}
                  <p className="mb-0 mt-3 text-xs text-muted coarse:hidden">{t("study.shortcuts")}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
