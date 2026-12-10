import { Check, Dices, MoreHorizontal, Sparkles } from "@/components/ui/Icon";
import { OptionsGroup, OptionsRow, OptionsSheet } from "@/components/common/OptionsSheet";
import { RoundButton } from "@/components/ui/DesignSystem";
import { useMediaQuery } from "@/features/play/lib/useMediaQuery";
import { lazy, Suspense, useState } from "react";
import { CubeNet } from "@/components/common/CubeNet";
import {
  SolveTimer,
  type TimerCompletion,
} from "@/components/common/SolveTimer";
import { useLanguage } from "@/contexts/LanguageContext";
import { formatTimerReadout } from "@/lib/solveHistory";
import type { LastLayerCatalogCase } from "@/lib/solverRuntime";
import { invertAlgorithm } from "@/lib/fastCube";
import { Button } from "@/components/ui/Button";
import { CaseScrambleRow } from "@/features/case-study";
import type { TimerEventId } from "@/lib/timerEvents";

const Puzzle3DCanvas = lazy(async () => ({
  default: (await import("@/features/puzzle-3d/components/Puzzle3DCanvas"))
    .Puzzle3DCanvas,
}));

export type StudyCasePanelProps = {
  scrambleEvent?: TimerEventId;
  activeCase: LastLayerCatalogCase | null;
  loading: boolean;
  mastered: boolean;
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
  lastElapsed,
  onTimerComplete,
  timerVersion,
  onGrade,
  onChooseNext,
  canChooseNext,
  scrambleEvent = "333",
}: StudyCasePanelProps) {
  const { t, language } = useLanguage();
  const phone = useMediaQuery("(max-width: 639px), (orientation: landscape) and (max-height: 540px) and (pointer: coarse)");
  const [menuOpen, setMenuOpen] = useState(false);

  if (!activeCase) {
    return (
      <section className="h-full rounded-card bg-surface">
        <div className="p-5 sm:p-6">
          <p className="mb-1 text-sm font-semibold text-muted">
            {t("study.queueLabel")}
          </p>
          <h2 className="text-base font-semibold tracking-tight text-ink">
            {loading ? t("study.loadingCases") : t("study.emptyCases")}
          </h2>
          {loading ? (
            <p
              className="mt-4 flex items-center gap-2 text-sm text-muted"
              role="status"
            >
              <span
                className="inline-block h-4 w-4 animate-spin rounded-full"
                aria-hidden="true"
              />
              {t("study.loadingCatalog")}
            </p>
          ) : null}
        </div>
      </section>
    );
  }

  return (
    <section
      className="h-full rounded-card bg-surface"
      aria-label={t("study.caseLabel")}
    >
      <div className="flex items-center justify-between gap-3 px-4 py-3 sm:flex-wrap sm:px-6 sm:py-4">
        <div className="min-w-0">
          <p className="mb-1 text-xs font-semibold text-muted max-sm:hidden">
            {t("study.caseLabel")}
          </p>
          <h2 className="text-base font-semibold tracking-tight text-ink lg:text-xl">
            {"name" in activeCase && typeof activeCase.name === "string"
              ? activeCase.name
              : `${activeCase.family.toUpperCase()} · ${activeCase.group} · ${activeCase.id}`}
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={
              mastered
                ? "inline-flex items-center rounded-full bg-success px-2.5 py-1 text-xs font-semibold text-on-success"
                : "inline-flex items-center rounded-full bg-surface-3 px-2.5 py-1 text-xs font-semibold text-ink"
            }
          >
            {mastered ? t("study.mastered") : t("study.learning")}
          </span>
          {!phone ? (
            <Button
              type="button"
              variant="secondary"
              size="plain"
              className="px-3 py-1.5 text-xs max-sm:hidden"
              onClick={onChooseNext}
              disabled={!canChooseNext}
            >
              <Dices className="text-base" />
              {t("study.chooseNext")}
            </Button>
          ) : null}
          {phone ? (
            <RoundButton
              size="sm"
              label={t("study.practice.options")}
              icon={<MoreHorizontal />}
              onClick={() => setMenuOpen(true)}
            />
          ) : null}
        </div>
      </div>

      <div className="p-4 pt-0 sm:p-6">
        <div className="grid grid-cols-12 gap-4 sm:gap-6">
          <div className="col-span-12 lg:col-span-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div
                className="inline-flex flex-wrap items-center gap-1 text-xs"
                role="group"
                aria-label={t("study.viewLabel")}
              >
                <Button
                  type="button"
                  variant={view === "2d" ? "selected" : "secondary"}
                  size="plain"
                  className="px-4 py-2 text-sm"
                  aria-pressed={view === "2d"}
                  onClick={() => onViewChange("2d")}
                >
                  2D
                </Button>
                <Button
                  type="button"
                  variant={view === "3d" ? "selected" : "secondary"}
                  size="plain"
                  className="px-4 py-2 text-sm"
                  aria-pressed={view === "3d"}
                  onClick={() => onViewChange("3d")}
                >
                  3D
                </Button>
              </div>
              <span className="text-sm text-muted max-sm:hidden">
                {t("study.viewRecallTime")}
              </span>
            </div>

            {view === "2d" ? (
              <div className="rounded-xl bg-surface-2 p-4 text-center">
                <CubeNet
                  state={activeCase.state}
                  lastLayerOnly={
                    activeCase.family === "oll" || activeCase.family === "pll"
                  }
                />
              </div>
            ) : (
              <div className="relative h-64 w-full overflow-hidden rounded-xl bg-surface-2">
                <Suspense
                  fallback={
                    <div className="flex h-64 items-center justify-center text-sm text-muted">
                      {t("twoByTwo.loading3d")}
                    </div>
                  }
                >
                  <Puzzle3DCanvas
                    eventId="333"
                    puzzle="3x3x3"
                    scramble={invertAlgorithm(activeCase.algorithm)}
                    language={language}
                  />
                </Suspense>
              </div>
            )}

            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                type="button"
                variant="secondary"
                size="plain"
                className="px-3 py-1.5 text-xs"
                onClick={onToggleAlgorithm}
              >
                {showAlgorithm ? (
                  <Check className="text-base" />
                ) : (
                  <Sparkles className="text-base" />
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
              <pre className="mt-4 rounded-xl bg-surface-2 p-4 font-mono text-wrap">
                {activeCase.algorithm}
              </pre>
            ) : null}
            <CaseScrambleRow
              eventId={scrambleEvent}
              scramble={invertAlgorithm(activeCase.algorithm)}
            />
          </div>

          <div className="col-span-12 lg:col-span-6">
            <div className="h-full rounded-card bg-surface-2">
              <div className="flex h-full flex-col justify-center p-4 sm:p-6 lg:p-8 lg:text-center">
                <p className="mb-1 text-sm font-semibold text-muted max-sm:hidden">
                  {t("study.recallTitle")}
                </p>
                <h3 className="text-base font-semibold tracking-tight text-ink max-sm:hidden">
                  {t("study.timeThisCase")}
                </h3>
                <p className="text-sm text-muted max-sm:hidden">{t("study.recallHint")}</p>

                <SolveTimer
                  key={timerVersion}
                  onComplete={onTimerComplete}
                  soundEnabled={false}
                  inspectionEnabled={false}
                />

                <div className="mt-4">
                  <p className="mb-2 text-sm text-muted">
                    {lastElapsed === null
                      ? t("study.stopToGrade")
                      : `${t("study.result")} · ${formatTimerReadout(lastElapsed)}`}
                  </p>
                  {lastElapsed !== null ? (
                    <div className="grid grid-cols-12 gap-2">
                      <div className="col-span-6">
                        <GradeButton
                          label={t("study.gradeAgain")}
                          tone="red"
                          onClick={() => onGrade("again")}
                        />
                      </div>
                      <div className="col-span-6">
                        <GradeButton
                          label={t("study.gradeHard")}
                          tone="ink"
                          onClick={() => onGrade("hard")}
                        />
                      </div>
                      <div className="col-span-6">
                        <GradeButton
                          label={t("study.gradeGood")}
                          tone="mint"
                          onClick={() => onGrade("good")}
                        />
                      </div>
                      <div className="col-span-6">
                        <GradeButton
                          label={t("study.gradeEasy")}
                          tone="mint"
                          onClick={() => onGrade("easy")}
                        />
                      </div>
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <OptionsSheet open={menuOpen} onOpenChange={setMenuOpen} title={t("study.caseLabel")}>
        <OptionsGroup title={t("study.practice.options")}>
          <OptionsRow
            icon={<Dices />}
            label={t("study.chooseNext")}
            onClick={() => {
              setMenuOpen(false);
              onChooseNext();
            }}
          />
          <OptionsRow
            icon={<Check />}
            label={mastered ? t("study.unmarkMastered") : t("study.markMastered")}
            onClick={() => {
              setMenuOpen(false);
              onToggleMastered();
            }}
          />
        </OptionsGroup>
      </OptionsSheet>
    </section>
  );
}

function GradeButton({
  label,
  tone,
  onClick,
}: {
  label: string;
  tone: "red" | "ink" | "mint";
  onClick: () => void;
}) {
  const className =
    tone === "red"
      ? "inline-flex items-center justify-center rounded-full bg-transparent px-4 py-2 text-sm font-semibold text-danger transition hover:bg-danger-soft"
      : tone === "mint"
        ? "inline-flex items-center justify-center rounded-full bg-primary px-4 py-2 text-sm font-semibold text-on-primary transition hover:bg-primary-hover"
        : "inline-flex items-center justify-center rounded-full bg-surface px-4 py-2 text-sm font-semibold text-ink transition hover:bg-surface-2";
  return (
    <button type="button" onClick={onClick} className={`${className} w-full`}>
      {label}
    </button>
  );
}
