import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { useLanguage } from "@/contexts/LanguageContext";
import { formatNumber, localeOf } from "@/lib/locale";
import { formatSolveTime, type SolveHistoryEntry } from "@/lib/solveHistory";
import type { SolveSession } from "@/lib/solveSessions";
import { buildCoachGoalProgress, COACH_GOAL_HIT_RATE, COACH_GOAL_MIN_ATTEMPTS, COACH_GOAL_TARGETS, type CoachGoalTarget } from "../lib/coachGoals";
import { COACH_GOAL_KEY, readCoachGoal, writeCoachGoal } from "../lib/coachGoalPreference";

const goalLabel = (target: CoachGoalTarget) => `Sub-${target / 1_000}`;
// The global coarse-pointer rule is outside Tailwind layers: opt out of its
// 44px minimum and press scaling instead of letting a goal target shrink.
const goalButtonClass = "!min-h-[48px] min-w-0 !transform-none !transition-none";

export function CoachGoalCard({
  entries,
  sessions,
  now,
  onGoalChange,
  evidenceState = "ready",
}: {
  entries: readonly SolveHistoryEntry[];
  sessions: readonly SolveSession[];
  now: number;
  evidenceState?: "ready" | "loading" | "error";
  onGoalChange?: (target: CoachGoalTarget | null, persisted: boolean) => void;
}) {
  const { t, language } = useLanguage();
  const [goal, setGoal] = useState(readCoachGoal);
  const [storageFailed, setStorageFailed] = useState(false);
  useEffect(() => {
    const refresh = (event: StorageEvent) => {
      if (event.key !== COACH_GOAL_KEY && event.key !== null) return;
      const next = readCoachGoal();
      setGoal(next);
      setStorageFailed(false);
      onGoalChange?.(next, true);
    };
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, [onGoalChange]);
  const chooseGoal = (next: CoachGoalTarget | null) => {
    const persisted = writeCoachGoal(next);
    setStorageFailed(!persisted);
    setGoal(next);
    onGoalChange?.(next, persisted);
  };
  const progress = useMemo(() => goal === null || evidenceState !== "ready" ? null : buildCoachGoalProgress(entries, sessions, goal, now), [entries, sessions, goal, now, evidenceState]);
  const locale = localeOf(language);
  const count = (value: number) => formatNumber(value, locale);
  // Do not round a measured 79.99% to the required 80% visually.
  const percent = (value: number) => formatNumber(Math.floor(value * 1_000) / 1_000, locale, { style: "percent", maximumFractionDigits: 1 });

  return (
    <Card padded className="flex min-w-0 flex-col gap-3">
      <h2 className="text-lg font-semibold text-ink">{t("coach.goal.title")}</h2>
      <p className="m-0 text-sm leading-relaxed text-muted">{t("coach.goal.intro")}</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label={t("coach.goal.choose")}>
        <Button type="button" variant={goal === null ? "selected" : "soft"} className={goalButtonClass} aria-pressed={goal === null} onClick={() => chooseGoal(null)}>
          {t("coach.goal.none")}
        </Button>
        {COACH_GOAL_TARGETS.map(target => (
          <Button key={target} type="button" variant={goal === target ? "selected" : "soft"} className={goalButtonClass} aria-pressed={goal === target} onClick={() => chooseGoal(target)}>
            {goalLabel(target)}
          </Button>
        ))}
      </div>
      {storageFailed ? <p className="m-0 text-sm text-warning" role="status">{t("coach.goal.storageFailed")}</p> : null}
      {goal !== null && evidenceState !== "ready" ? <p role="status" className="m-0 text-sm text-muted">{t(`coach.directEvidence.${evidenceState}`)}</p> : null}
      {goal !== null && progress ? (
        <div className="flex min-w-0 flex-col gap-2">
          <p className="m-0 text-sm font-semibold text-ink">{t("coach.goal.recent")}</p>
          {progress.recent.attemptCount === 0 ? (
            <p className="m-0 text-sm text-muted" role="status">{t("coach.goal.empty")}</p>
          ) : (
            <>
              <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <strong className="text-base font-semibold text-ink tabular-nums">
                  {t("coach.goal.actualHits", { hit: count(progress.recent.underCount), total: count(progress.recent.attemptCount), target: goalLabel(goal) })}
                </strong>
                {progress.recent.enoughAttempts && progress.recent.hitRate !== null ? (
                  <span className="text-sm tabular-nums text-ink">{percent(progress.recent.hitRate)}</span>
                ) : null}
              </div>
              {progress.recent.enoughAttempts ? (
                <ProgressBar
                  value={progress.recent.underCount}
                  max={progress.recent.attemptCount}
                  label={t("coach.goal.hitRate")}
                  valueText={t("coach.goal.actualHits", { hit: count(progress.recent.underCount), total: count(progress.recent.attemptCount), target: goalLabel(goal) })}
                  size="md"
                  tone={progress.recent.met ? "primary" : "warning"}
                />
              ) : null}
              <p className="m-0 text-sm text-muted">
                {t("coach.goal.weekMean", { mean: progress.recent.meanMs === null ? "—" : formatSolveTime(progress.recent.meanMs), count: count(progress.recent.validCount) })}
              </p>
              <p className="m-0 text-sm font-semibold text-ink" role="status">
                {progress.recent.enoughAttempts
                  ? t(progress.recent.met ? "coach.goal.met" : "coach.goal.notMet")
                  : t("coach.goal.needMore", { count: count(COACH_GOAL_MIN_ATTEMPTS - progress.recent.attemptCount) })}
              </p>
            </>
          )}
          {progress.recent.enoughAttempts && progress.prior.enoughAttempts && progress.prior.hitRate !== null ? (
            <p className="m-0 text-sm text-muted">
              {t("coach.goal.priorRate", { hit: count(progress.prior.underCount), total: count(progress.prior.attemptCount), rate: percent(progress.prior.hitRate) })}
            </p>
          ) : (
            <p className="m-0 text-xs text-muted">{t("coach.goal.compareLow", { count: count(COACH_GOAL_MIN_ATTEMPTS) })}</p>
          )}
          <p className="m-0 text-xs leading-relaxed text-muted">
            {t("coach.goal.rule", { count: count(COACH_GOAL_MIN_ATTEMPTS), rate: percent(COACH_GOAL_HIT_RATE), target: goalLabel(goal) })}
          </p>
        </div>
      ) : null}
      <p className="m-0 text-xs leading-relaxed text-muted">{t("coach.goal.local")}</p>
    </Card>
  );
}
