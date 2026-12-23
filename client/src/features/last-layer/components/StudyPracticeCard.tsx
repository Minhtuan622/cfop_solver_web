import { PreviewViewToggle } from "@/features/puzzle-3d/components/PreviewViewToggle";
import { GoalDoneNotice } from "@/features/case-study/components/GoalDoneNotice";
import { useState } from "react";
import { LazyPuzzle3DCanvas } from "@/components/common/LazyPuzzle3DCanvas";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { ArrowLeft, Check, Dices, Eye, EyeOff, MoreHorizontal } from "@/components/ui/Icon";
import { SolveTimer, type TimerCompletion } from "@/components/common/SolveTimer";
import { Button } from "@/components/ui/Button";
import { Dropdown, DropdownItem, MENU_ITEM_CLASS } from "@/components/ui/Dropdown";
import { CaseStatsLine } from "@/features/case-study/components/CaseStatsLine";
import { useRestoreFocus } from "@/features/case-study/useRestoreFocus";
import { useCaseView } from "@/features/case-study/useCaseView";
import { DAILY_GOAL_CHOICES } from "@/features/case-study/dailyGoal";
import { AlgorithmBlock } from "@/features/case-study/components/AlgorithmBlock";
import { useLanguage } from "@/contexts/LanguageContext";
import { CaseScrambleRow } from "@/features/case-study";
import { nextIntervalLabel, useStudyShortcuts } from "@/features/case-study/gradeSupport";
import { KeyHint, useRevealOnMount } from "@/features/case-study/components/GradeButtons";
import { invertAlgorithm } from "@/lib/fastCube";
import { formatTimerReadout } from "@/lib/solveHistory";
import type { CaseStudyGrade, CaseStudyRecord } from "@/lib/caseStudy";
import type { LastLayerCatalogCase } from "@/lib/solverRuntime";
import { CaseDiagramImage } from "./CaseDiagramImage";

export type StudyPracticeCardProps = {
  activeCase: (LastLayerCatalogCase & { name?: string }) | null;
  /** Nhãn bộ đang luyện, ví dụ "PLL". */
  setLabel: string;
  setMastered: number;
  setTotal: number;
  mastered: boolean;
  record?: CaseStudyRecord;
  showAlgorithm: boolean;
  onToggleAlgorithm: () => void;
  onToggleMastered: () => void;
  lastElapsed: number | null;
  onTimerComplete: (completion: TimerCompletion) => void;
  timerVersion: number;
  onGrade: (grade: CaseStudyGrade) => void;
  onChooseNext: () => void;
  canChooseNext: boolean;
  reviewedToday: number;
  dailyGoal: number;
  onDailyGoalChange?: (goal: number) => void;
  onExit: () => void;
};

export function StudyPracticeCard({
  activeCase,
  setLabel,
  setMastered,
  setTotal,
  mastered,
  record,
  showAlgorithm,
  onToggleAlgorithm,
  onToggleMastered,
  lastElapsed,
  onTimerComplete,
  timerVersion,
  onGrade,
  onChooseNext,
  canChooseNext,
  reviewedToday,
  dailyGoal,
  onDailyGoalChange,
  onExit,
}: StudyPracticeCardProps) {
  const { t, language } = useLanguage();
  const [view, setView] = useCaseView();
  const gradeRef = useRevealOnMount<HTMLDivElement>(lastElapsed !== null);
  const onModeChange = useStudyShortcuts({ canGrade: lastElapsed !== null, onGrade, onToggleAlgorithm, onChooseNext });
  const cardRef = useRestoreFocus<HTMLElement>(`${activeCase?.id}:${lastElapsed === null}`);
  const [goalDismissed, setGoalDismissed] = useState(false);
  const percent = Math.min(100, Math.round((reviewedToday / Math.max(1, dailyGoal)) * 100));

  const caseImage = activeCase ? (
    <CaseDiagramImage
      lane="cfop"
      state={`cfop:${activeCase.id}`}
      label={activeCase.name ?? activeCase.id}
      facelets={activeCase.state}
      caseId={activeCase.id}
      family={activeCase.family}/>
  ) : null;

  const topBar = (
    <div className="flex items-center justify-between gap-3 pb-3 sm:pb-4">
      <Button type="button" variant="ghost" size="md" icon={<ArrowLeft className="text-base" />} onClick={onExit}>
        {t("study.practice.exit")}
      </Button>
      <div className="flex max-w-xs flex-1 items-center gap-3">
        <ProgressBar value={percent} label={t("study.goalProgress")} className="flex-1" />
        <span className="whitespace-nowrap text-sm tabular-nums text-muted">
          {t("study.practice.today", { done: reviewedToday, goal: dailyGoal })}
        </span>
      </div>
      <Dropdown
        id="study-practice-menu"
        label={t("study.practice.options")}
        variant="soft"
        align="end"
        button={<MoreHorizontal className="text-base" aria-hidden="true" />}
      >
        <DropdownItem className={MENU_ITEM_CLASS} disabled={!canChooseNext} onSelect={onChooseNext}>
          <Dices className="text-base" aria-hidden="true" />
          {t("study.chooseNext")}
        </DropdownItem>
        <DropdownItem className={MENU_ITEM_CLASS} onSelect={onToggleMastered}>
          <Check className="text-base" aria-hidden="true" />
          {mastered ? t("study.unmarkMastered") : t("study.markMastered")}
        </DropdownItem>
        {onDailyGoalChange
          ? DAILY_GOAL_CHOICES.map(goal => (
              <DropdownItem key={goal} className={MENU_ITEM_CLASS} onSelect={() => onDailyGoalChange(goal)}>
                <Check className={goal === dailyGoal ? "text-base" : "text-base invisible"} aria-hidden="true" />
                {t("study.goalOption", { count: goal })}
              </DropdownItem>
            ))
          : null}
      </Dropdown>
    </div>
  );

  if (!activeCase) return <div>{topBar}</div>;

  const name = activeCase.name ?? `${activeCase.family.toUpperCase()} · ${activeCase.id}`;

  return (
    <div>
      {topBar}
      {reviewedToday >= dailyGoal && !goalDismissed ? <GoalDoneNotice onFinish={onExit} onDismiss={() => setGoalDismissed(true)} /> : null}
      <section ref={cardRef} tabIndex={-1} className="rounded-card bg-surface p-4 sm:p-6 short:grid short:grid-cols-2 short:grid-rows-[auto_auto_1fr] short:gap-x-4 short:gap-y-3 short:p-4" aria-label={t("study.caseLabel")}>
        <div className="flex items-start justify-between gap-3 sm:flex-wrap short:col-start-1 short:row-start-1">
          {view === "2d" ? <div className="w-24 shrink-0 sm:hidden short:block">{caseImage}</div> : null}
          <div className="min-w-0 flex-1">
            <p className="mb-1 text-xs font-semibold text-muted">
              {t("study.practice.progress", { set: setLabel, mastered: setMastered, total: setTotal })}
            </p>
            <h2 className="text-2xl font-semibold tracking-tight text-ink">{name}</h2>
            <CaseStatsLine record={record} />
          </div>
          <span
            className={
              mastered
                ? "inline-flex items-center rounded-full bg-success-soft px-2.5 py-1 text-xs font-semibold text-success"
                : "inline-flex items-center rounded-full bg-primary-soft px-2.5 py-1 text-xs font-semibold text-primary"
            }
          >
            {mastered ? t("study.mastered") : t("study.learning")}
          </span>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-4 sm:mt-5 sm:gap-6 lg:grid-cols-2 short:contents">
          <div className={`flex min-w-0 flex-col gap-3 short:col-start-1 short:row-start-3 ${view === "2d" ? "max-sm:order-last" : ""}`}>
            <div className={`flex items-center justify-center rounded-card bg-surface-2 p-3 sm:p-5 short:p-2 ${view === "2d" ? "max-sm:hidden short:hidden" : ""}`}>
              {view === "2d" ? (
                <div className="w-full max-w-40 sm:max-w-64 short:max-w-32">{caseImage}</div>
              ) : (
                <div className="relative h-64 w-full overflow-hidden rounded-xl max-sm:h-40 short:h-44">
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
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <PreviewViewToggle className="mt-0 self-auto" value={view} onChange={setView} language={language} />
              <Button
                type="button"
                variant="soft"
                size="sm"
                aria-pressed={showAlgorithm}
                icon={showAlgorithm ? <EyeOff className="text-base" /> : <Eye className="text-base" />}
                onClick={onToggleAlgorithm}
              >
                {showAlgorithm ? t("study.hideAlgorithm") : t("study.showAlgorithm")}
              </Button>
            </div>
            {showAlgorithm ? (
              <AlgorithmBlock key={activeCase.algorithm} algorithm={activeCase.algorithm} />
            ) : null}
          </div>

          <div className="flex min-w-0 flex-col gap-3 short:contents">
            <div className="short:col-start-1 short:row-start-2">
              <CaseScrambleRow eventId="333" scramble={invertAlgorithm(activeCase.algorithm)} />
            </div>
            <div className="flex min-w-0 flex-col gap-3 short:col-start-2 short:row-span-3 short:row-start-1">
            <div className="rounded-card bg-surface-2 p-1 sm:p-2">
              <SolveTimer
                key={timerVersion}
                onComplete={onTimerComplete}
                onModeChange={onModeChange}
                soundEnabled={false}
                inspectionEnabled={false}
                compact
              />
            </div>
            <div ref={gradeRef} className="flex scroll-mb-28 flex-col gap-2">
              <p className="text-center text-sm text-muted" aria-live="polite">
                {lastElapsed === null
                  ? t("study.practice.stopToGrade")
                  : `${t("study.result")} · ${formatTimerReadout(lastElapsed)}`}
              </p>
              <div className={`grid grid-cols-2 gap-2 ${lastElapsed === null ? "max-sm:hidden" : ""}`}>
                <Button type="button" variant="soft" size="lg" className="h-auto flex-col !gap-0 py-2" disabled={lastElapsed === null} onClick={() => onGrade("again")}>
                  <span>
                    <KeyHint value={1} />
                    {t("study.practice.notYet")}
                  </span>
                  <span className="text-xs font-normal opacity-80">{nextIntervalLabel(t, record?.intervalDays ?? 0, "again")}</span>
                </Button>
                <Button type="button" variant="primary" size="lg" className="h-auto flex-col !gap-0 py-2" disabled={lastElapsed === null} onClick={() => onGrade("good")}>
                  <span>
                    <KeyHint value={3} />
                    {t("study.practice.remembered")}
                  </span>
                  <span className="text-xs font-normal opacity-80">{nextIntervalLabel(t, record?.intervalDays ?? 0, "good")}</span>
                </Button>
              </div>
              {lastElapsed !== null ? (
                <div className="flex items-center justify-center gap-2 text-xs text-muted" role="group" aria-label={t("study.practice.hardEasy")}>
                  <Button type="button" variant="ghost" size="xs" onClick={() => onGrade("hard")}>
                    <KeyHint value={2} />
                    {t("study.gradeHard")} · {nextIntervalLabel(t, record?.intervalDays ?? 0, "hard")}
                  </Button>
                  <Button type="button" variant="ghost" size="xs" onClick={() => onGrade("easy")}>
                    <KeyHint value={4} />
                    {t("study.gradeEasy")} · {nextIntervalLabel(t, record?.intervalDays ?? 0, "easy")}
                  </Button>
                </div>
              ) : null}
            </div>
            </div>
          </div>
        </div>
      </section>
      <p className="mt-3 text-center text-sm text-muted max-sm:hidden">
        {t("study.practice.nextHint")} <span className="coarse:hidden">{t("study.shortcuts")}</span>
      </p>
    </div>
  );
}
