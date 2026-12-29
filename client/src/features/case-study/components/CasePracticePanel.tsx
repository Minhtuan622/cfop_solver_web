import { CaseHeader } from "./CaseHeader";
import { CaseResultGrades, ShowAlgorithmButton } from "./CaseParts";
import { useRestoreFocus } from "../useRestoreFocus";
import type { ReactNode } from "react";
import { Check } from "@/components/ui/Icon";
import {
  SolveTimer,
  type TimerCompletion,
} from "@/components/common/SolveTimer";
import { CaseOptionsMenu } from "./CaseOptionsMenu";
import { useStudyShortcuts } from "../gradeSupport";
import { AlgorithmBlock } from "./AlgorithmBlock";
import { useLanguage } from "@/contexts/LanguageContext";
import { Button } from "@/components/ui/Button";
import type { CaseStudyGrade, CaseStudyRecord } from "@/lib/caseStudy";
import { CaseScrambleRow, type CasePractice } from "./CaseScrambleRow";
import { SHORT_SPLIT } from "./shortSplit";

export type CasePracticeProps<Case> = {
  activeCase: Case | null;
  mastered: boolean;
  /** Bản ghi ôn của case đang xem: số liệu và hạn kế tiếp trên nút chấm. */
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
};

export type CasePracticePanelProps<Case extends { name: string; algorithm: string }> =
  Omit<CasePracticeProps<Case>, "activeCase"> & {
    activeCase: Case;
    caseLabel: string;
    preview: ReactNode;
    previewFooter?: ReactNode;
    /** Hình nhỏ đứng cạnh tên case, như thẻ luyện 3×3 trên điện thoại. */
    thumbnail?: ReactNode;
    toolbarStart?: ReactNode;
    caseScramble?: CasePractice;
  };

export function CasePracticeEmpty() {
  const { t } = useLanguage();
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
          {t("study.emptyCases")}
        </h2>
      </div>
    </section>
  );
}

export function CasePracticePanel<Case extends { name: string; algorithm: string }>({
  activeCase,
  mastered,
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
  caseLabel,
  preview,
  previewFooter,
  thumbnail,
  toolbarStart,
  caseScramble,
}: CasePracticePanelProps<Case>) {
  const { t } = useLanguage();
  const cardRef = useRestoreFocus<HTMLElement>(`${activeCase.name}:${lastElapsed === null}`);
  const onModeChange = useStudyShortcuts({ canGrade: lastElapsed !== null, onGrade, onToggleAlgorithm, onChooseNext });

  return (
    <section
      ref={cardRef}
      tabIndex={-1}
      className={`h-full rounded-card bg-surface ${SHORT_SPLIT.card}`}
      aria-label={t("study.caseLabel")}
    >
      <CaseHeader
        thumbnail={thumbnail}
        label={caseLabel}
        name={activeCase.name}
        record={record}
        mastered={mastered}
        canChooseNext={canChooseNext}
        onChooseNext={onChooseNext}
        onToggleMastered={onToggleMastered}
      />

      <div className={`p-4 pt-0 sm:p-6 ${SHORT_SPLIT.body}`}>
        <div className={`grid grid-cols-12 max-md:!gap-x-[min(0.75rem,3vw)] gap-4 sm:gap-6 ${SHORT_SPLIT.body}`}>
          {/* Điện thoại: hình, scramble, đồng hồ rồi mới tới công thức, như thẻ luyện 3×3, để nút Bắt đầu không bị che. */}
          <div className={`col-span-12 max-lg:contents lg:col-span-7 ${SHORT_SPLIT.main}`}>
            <div className="max-lg:col-span-12">
            <div
              className={
                toolbarStart ? "mb-4 flex flex-wrap items-center justify-between gap-2" : "hidden"
              }
            >
              {toolbarStart}
            </div>

            <div className="max-sm:[&_img]:mx-auto max-sm:[&_img]:max-h-36 max-sm:[&_svg.w-full]:mx-auto short:[&_img]:mx-auto short:[&_img]:max-h-44">{preview}</div>
            </div>
            <div className="max-lg:order-last max-lg:col-span-12">
            {previewFooter}

            <div className={previewFooter ? "mt-3 flex flex-wrap gap-2" : "mt-4 flex flex-wrap gap-2 max-lg:mt-0"}>
              <ShowAlgorithmButton shown={showAlgorithm} onClick={onToggleAlgorithm}
                variant="secondary"
                size="plain"
                className="px-3 py-1.5 text-xs" />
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
            {caseScramble ? (
              <div className="max-lg:col-span-12">
                <CaseScrambleRow {...caseScramble} />
              </div>
            ) : null}
          </div>

          <div className={`col-span-12 lg:col-span-5 ${SHORT_SPLIT.timer}`}>
            <div className="rounded-card bg-surface-2">
              <div className="p-4 max-sm:py-2 sm:p-6">
                <SolveTimer
                  key={timerVersion}
                  onComplete={onTimerComplete}
                  onModeChange={onModeChange}
                  soundEnabled={false}
                  inspectionEnabled={false}
                  compact
                />

                <div className="mt-4">
                  <CaseResultGrades lastElapsed={lastElapsed} intervalDays={record?.intervalDays ?? 0} onGrade={onGrade} />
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
