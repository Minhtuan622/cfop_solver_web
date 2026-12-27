import { useMemo } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import type { SolveSession } from "@/lib/solveSessions";
import { formatDate, formatNumber, localeOf } from "@/lib/locale";
import {
  buildWeeklyGoalEvidence, WEEKLY_GOAL_WEEKS, WEEKLY_GOAL_MIN_ATTEMPTS, WEEKLY_GOAL_MIN_WEEKS,
  WEEKLY_GOAL_RECENT, WEEKLY_GOAL_MIN_OUTCOMES, WEEKLY_GOAL_MIN_GAIN, WEEKLY_GOAL_MAX_CALIBRATION_GAP,
  type ForecastBlock, type WeeklyGoalTarget, type WeeklyGoalWeek,
} from "../lib/weeklyGoalForecast";

function BlockEvidence({ block, label, first, last }: { block: ForecastBlock; label: string; first: WeeklyGoalWeek; last: WeeklyGoalWeek }) {
  const { t, language } = useLanguage();
  const locale = localeOf(language);
  const score = (n: number) => formatNumber(n, locale, { minimumFractionDigits: 2, maximumFractionDigits: 3 });
  return (
    <div className="min-w-0 text-xs text-muted">
      <p className="m-0 font-semibold text-ink">{label}</p>
      <p className="m-0 mt-1">{formatDate(first.start, locale)} – {formatDate(last.end - 1, locale)}</p>
      <p className="m-0 mt-1">{t("history.weeklyGoal.blockHits", { hits: block.hits, count: block.count })}</p>
      <p className="m-0">{t("history.weeklyGoal.blockBrier", { model: score(block.modelBrier), baseline: score(block.baselineBrier) })}</p>
      <p className="m-0">{t("history.weeklyGoal.blockCalibration", { model: Math.round(block.meanPrediction * 100), actual: Math.round(block.observedRate * 100) })}</p>
    </div>
  );
}

function Target({ target, qualifying }: { target: WeeklyGoalTarget; qualifying: readonly WeeklyGoalWeek[] }) {
  const qualifyingWeeks = qualifying.length;
  const { t } = useLanguage();
  const forecast = target.forecast;
  return (
    <div className="min-w-0 rounded-panel bg-surface-2 p-3">
      <h3 className="m-0 text-sm font-semibold text-ink">Sub-{target.thresholdMs / 1000} Ao5</h3>
      <p className="m-0 mt-2 text-sm text-muted">{t("history.weeklyGoal.hits", { hits: target.hits, count: qualifyingWeeks })}</p>
      <p className="m-0 text-xs text-muted">{t("history.weeklyGoal.recentHits", { hits: target.recentHits, count: target.recentWeeks })}</p>
      {forecast.probability === null ? (
        <p className="m-0 mt-3 text-sm text-ink">{t(`history.weeklyGoal.reason.${forecast.reason}`, {
          min: WEEKLY_GOAL_MIN_WEEKS, missing: Math.max(0, WEEKLY_GOAL_MIN_WEEKS - qualifyingWeeks),
        })}</p>
      ) : (
        <>
          <p className="m-0 mt-3 text-xs text-muted">{t("history.weeklyGoal.conditional")}</p>
          <p className="m-0 font-display text-2xl font-bold tabular-nums text-ink">{Math.round(forecast.probability * 100)}%</p>
        </>
      )}
      {forecast.blocks.length === 2 ? (
        <div className="mt-3 flex flex-col gap-3">
          <p className="m-0 text-xs text-muted">{t("history.weeklyGoal.trainingWeeks", { count: forecast.trainingWeeks })}</p>
          <BlockEvidence label={t("history.weeklyGoal.block1")} block={forecast.blocks[0]}
            first={qualifying[forecast.trainingWeeks]} last={qualifying[forecast.trainingWeeks + forecast.blocks[0].count - 1]} />
          <BlockEvidence label={t("history.weeklyGoal.block2")} block={forecast.blocks[1]}
            first={qualifying[forecast.trainingWeeks + forecast.blocks[0].count]} last={qualifying[qualifyingWeeks - 1]} />
        </div>
      ) : null}
    </div>
  );
}

/** Reuses the same owner-local history and normal 3×3 session selector as the next Ao5 view. */
export function WeeklyGoalForecastCard({ entries, sessions, sessionId, now }: {
  entries: readonly SolveHistoryEntry[];
  sessions: readonly SolveSession[];
  sessionId: string;
  now: number;
}) {
  const { t, language } = useLanguage();
  const evidence = useMemo(() => buildWeeklyGoalEvidence(entries, sessions, sessionId, now), [entries, sessions, sessionId, now]);
  if (!evidence) return null;
  const locale = localeOf(language);
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const qualifying = evidence.weeks.filter(week => week.attempts >= WEEKLY_GOAL_MIN_ATTEMPTS);
  const date = (ms: number) => formatDate(ms, locale, { year: "numeric", month: "numeric", day: "numeric" });
  return (
    <section aria-label={t("history.weeklyGoal.title")} className="min-w-0 rounded-card bg-surface p-4 sm:p-6">
      <h2 className="m-0 text-lg font-semibold text-ink">{t("history.weeklyGoal.title")}</h2>
      <p className="m-0 mt-2 text-sm text-muted">{t("history.weeklyGoal.definition", { weeks: WEEKLY_GOAL_WEEKS, attempts: WEEKLY_GOAL_MIN_ATTEMPTS })}</p>
      <p className="m-0 mt-2 text-xs text-muted">{t("history.weeklyGoal.coverage", { qualified: evidence.qualifyingWeeks, active: evidence.activeWeeks, total: WEEKLY_GOAL_WEEKS, attempts: evidence.attempts, dnf: evidence.dnf })}</p>
      <p className="m-0 mt-2 text-xs text-muted">{t("history.weeklyGoal.next", { from: date(evidence.next.start), to: date(evidence.next.end - 1), timezone })}</p>
      <div className="mt-3 grid grid-cols-1 items-start gap-2 md:grid-cols-3">
        {evidence.targets.map(target => <Target key={target.thresholdMs} target={target} qualifying={qualifying} />)}
      </div>
      <p className="m-0 mt-3 text-xs leading-relaxed text-muted">{t("history.weeklyGoal.backtest", {
        min: WEEKLY_GOAL_MIN_WEEKS, recent: WEEKLY_GOAL_RECENT, variation: WEEKLY_GOAL_MIN_OUTCOMES,
        gain: WEEKLY_GOAL_MIN_GAIN, gap: Math.round(WEEKLY_GOAL_MAX_CALIBRATION_GAP * 100),
      })}</p>
      <p className="m-0 mt-2 text-xs leading-relaxed text-muted">{t("history.weeklyGoal.limits")}</p>
    </section>
  );
}
