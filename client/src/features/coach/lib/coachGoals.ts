import type { SolveHistoryEntry } from "@/lib/solveHistory";
import type { SolveSession } from "@/lib/solveSessions";
import { coachEffectiveTime, coachFullSolveAttempts, COACH_TREND_DAYS } from "./coachAnalysis";

export const COACH_GOAL_TARGETS = [20_000, 15_000, 10_000] as const;
export type CoachGoalTarget = (typeof COACH_GOAL_TARGETS)[number];
export const COACH_GOAL_MIN_ATTEMPTS = 10;
export const COACH_GOAL_HIT_RATE = 0.8;

const WEEK_MS = COACH_TREND_DAYS * 24 * 60 * 60 * 1000;

export type CoachGoalWeek = {
  attemptCount: number;
  validCount: number;
  underCount: number;
  meanMs: number | null;
  hitRate: number | null;
  enoughAttempts: boolean;
  met: boolean;
};

export type CoachGoalProgress = {
  recent: CoachGoalWeek;
  prior: CoachGoalWeek;
};

function summarizeWeek(times: readonly (number | null)[], target: CoachGoalTarget): CoachGoalWeek {
  const valid = times.filter((time): time is number => time !== null);
  const underCount = valid.filter(time => time < target).length;
  const meanMs = valid.length ? valid.reduce((sum, time) => sum + time, 0) / valid.length : null;
  // DNF is a missed target in the denominator, while +2 uses effective time.
  const hitRate = times.length ? underCount / times.length : null;
  const enoughAttempts = times.length >= COACH_GOAL_MIN_ATTEMPTS;
  return {
    attemptCount: times.length,
    validCount: valid.length,
    underCount,
    meanMs,
    hitRate,
    enoughAttempts,
    // A weekly practice heuristic, not a WCA average or a personal record.
    met: enoughAttempts && hitRate !== null && hitRate >= COACH_GOAL_HIT_RATE && meanMs !== null && meanMs < target,
  };
}

/** Rolling seven-day windows, using exactly the same eligible attempts as Coach. */
export function buildCoachGoalProgress(
  entries: readonly SolveHistoryEntry[],
  sessions: readonly SolveSession[],
  target: CoachGoalTarget,
  now = Date.now(),
): CoachGoalProgress {
  const recent: (number | null)[] = [];
  const prior: (number | null)[] = [];
  const recentStart = now - WEEK_MS;
  const priorStart = recentStart - WEEK_MS;
  for (const entry of coachFullSolveAttempts(entries, sessions, now)) {
    if (entry.createdAt >= recentStart) recent.push(coachEffectiveTime(entry));
    else if (entry.createdAt >= priorStart) prior.push(coachEffectiveTime(entry));
  }
  return { recent: summarizeWeek(recent, target), prior: summarizeWeek(prior, target) };
}
