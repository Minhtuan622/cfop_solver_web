import { effectiveTime, type SolveHistoryEntry } from "@/lib/solveHistory";
import { DEFAULT_SESSION_ID, type SolveSession } from "@/lib/solveSessions";
import { isPracticeSessionId, practiceSessionIds } from "@shared/personalBests";
import { wcaAverage } from "@shared/wcaAverage";

export const WEEKLY_GOAL_WEEKS = 52;
export const WEEKLY_GOAL_MIN_ATTEMPTS = 10;
export const WEEKLY_GOAL_TARGETS_MS = [20_000, 15_000, 10_000] as const;
export const WEEKLY_GOAL_RECENT = 8;
export const WEEKLY_GOAL_INITIAL_TRAIN = 20;
export const WEEKLY_GOAL_TEST_BLOCK = 12;
export const WEEKLY_GOAL_MIN_WEEKS = WEEKLY_GOAL_INITIAL_TRAIN + 2 * WEEKLY_GOAL_TEST_BLOCK;
export const WEEKLY_GOAL_MIN_OUTCOMES = 3;
export const WEEKLY_GOAL_MIN_GAIN = 0.02;
export const WEEKLY_GOAL_MAX_CALIBRATION_GAP = 0.15;

type Week = { start: number; end: number };
export type WeeklyGoalWeek = Week & { attempts: number; valid: number; dnf: number; bestAo5Ms: number | null };

function monday(now: number) {
  const date = new Date(now);
  // Construct the target local date directly. Do not carry a normalized
  // 01:00 from a date whose midnight was skipped by a timezone transition.
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() - ((date.getDay() + 6) % 7));
}
function moveWeeks(date: Date, count: number) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + 7 * count).getTime();
}

/** Local Monday-to-Monday calendar weeks. DST may change their duration.
 * Excludes the entire current incomplete week from training and evaluation.
 */
export function completedGoalWeeks(now = Date.now()): { weeks: Week[]; next: Week } | null {
  if (!Number.isFinite(now) || !Number.isFinite(new Date(now).getTime())) return null;
  const current = monday(now);
  return {
    weeks: Array.from({ length: WEEKLY_GOAL_WEEKS }, (_, index) => ({
      start: moveWeeks(current, index - WEEKLY_GOAL_WEEKS),
      end: moveWeeks(current, index - WEEKLY_GOAL_WEEKS + 1),
    })),
    next: { start: moveWeeks(current, 1), end: moveWeeks(current, 2) },
  };
}

function validSession(sessions: readonly SolveSession[], sessionId: string) {
  if (sessionId === DEFAULT_SESSION_ID) return true;
  const practice = practiceSessionIds(sessions);
  return !isPracticeSessionId(sessionId, practice) && sessions.some(session =>
    session.id === sessionId && session.kind === "normal" && session.eventId === "333" && session.deletedAt === undefined
  );
}

// Same legacy case-tag guard as the next-Ao5 estimate and full-solve Coach.
const CASE_TAG = /^(?:F2L-\d{2}(?:-(?:FL|BR|BL))?|OLL-\d{2}|PLL-(?:Aa|Ab|[EFHYTVZ]|Ga|Gb|Gc|Gd|Ja|Jb|Na|Nb|Ra|Rb|Ua|Ub)|COLL-(?:AS|Sune|Pi|[LUTH])-\d+|OLLCP-\d{2}-\d+|ZBLL[A-Z]+-\d+|1LLL-\d{2}-\d+)$/i;

function summarizeWeek(week: Week, entries: SolveHistoryEntry[]): WeeklyGoalWeek {
  const times = entries.sort((a, b) => b.createdAt - a.createdAt).map(effectiveTime);
  let best: number | null = null;
  // Use only five consecutive eligible attempts wholly inside this week:
  // never borrow a result from the previous week or ignore a DNF.
  for (let i = 0; i + 5 <= times.length; i += 1) {
    const ao5 = wcaAverage(times.slice(i, i + 5));
    if (ao5 !== null && (best === null || ao5 < best)) best = ao5;
  }
  const valid = times.filter(ms => ms !== null).length;
  return { ...week, attempts: times.length, valid, dnf: times.length - valid, bestAo5Ms: best };
}

function scopedWeekEvidence(
  entries: readonly SolveHistoryEntry[], sessions: readonly SolveSession[], sessionId: string, weeks: Week[],
): WeeklyGoalWeek[] {
  if (!validSession(sessions, sessionId) || !weeks.length) return weeks.map(week => summarizeWeek(week, []));
  const byWeek = new Map(weeks.map(week => [week.start, [] as SolveHistoryEntry[]]));
  const deleted = new Set(entries.filter(entry => entry.deletedAt !== undefined).map(entry => entry.id));
  const seen = new Set<string>();
  for (const entry of entries) {
    if (!entry.id || deleted.has(entry.id) || seen.has(entry.id) ||
      !Number.isFinite(entry.createdAt) || entry.createdAt < weeks[0].start || entry.createdAt >= weeks.at(-1)!.end ||
      (entry.eventId ?? "333") !== "333" || (entry.sessionId ?? DEFAULT_SESSION_ID) !== sessionId ||
      entry.inputKind !== "scramble" || entry.source === "video" || entry.fmc || entry.multiBlind ||
      !Array.isArray(entry.tags) || entry.tags.some(tag => CASE_TAG.test(tag)) ||
      !Number.isFinite(entry.elapsedMs) || entry.elapsedMs > Number.MAX_SAFE_INTEGER / 8 ||
      !(entry.elapsedMs > 0 || (entry.elapsedMs === 0 && entry.penalty === "DNF")) ||
      (entry.penalty !== "none" && entry.penalty !== "+2" && entry.penalty !== "DNF")) continue;
    const bucket = byWeek.get(monday(entry.createdAt).getTime());
    if (!bucket) continue;
    seen.add(entry.id);
    bucket.push(entry);
  }
  return weeks.map(week => summarizeWeek(week, byWeek.get(week.start)!));
}

export type ForecastBlock = {
  count: number;
  hits: number;
  modelBrier: number;
  baselineBrier: number;
  meanPrediction: number;
  observedRate: number;
  calibrationGap: number;
};
export type ForecastReason = "insufficient" | "unbalanced" | "noGain" | "calibration" | "passed";
export type WeeklyForecast = {
  trainingWeeks: number;
  blocks: ForecastBlock[];
  probability: number | null;
  reason: ForecastReason;
};

// Fixed Laplace smoothing, 1 pseudo-hit and 1 pseudo-miss. No fitted/tuned
// parameters, and no probabilities of 0 or 1 from a finite sample.
function smoothedRate(outcomes: readonly boolean[]) {
  return (outcomes.filter(Boolean).length + 1) / (outcomes.length + 2);
}

function backtestBlock(outcomes: readonly boolean[], start: number, end: number): ForecastBlock {
  let modelLoss = 0, baselineLoss = 0, predictionSum = 0, hits = 0;
  for (let idx = start; idx < end; idx += 1) {
    // Rolling origin. At each step the two predictions can see only prior
    // qualifying completed weeks; even later test outcomes are unavailable.
    const past = outcomes.slice(0, idx);
    const baseline = smoothedRate(past);
    const model = smoothedRate(past.slice(-WEEKLY_GOAL_RECENT));
    const actual = outcomes[idx] ? 1 : 0;
    modelLoss += (model - actual) ** 2;
    baselineLoss += (baseline - actual) ** 2;
    predictionSum += model;
    hits += actual;
  }
  const count = end - start;
  const meanPrediction = predictionSum / count;
  const observedRate = hits / count;
  return {
    count, hits, modelBrier: modelLoss / count, baselineBrier: baselineLoss / count,
    meanPrediction, observedRate, calibrationGap: Math.abs(meanPrediction - observedRate),
  };
}

/**
 * Evaluate one predeclared simple recent-8 model against an expanding-rate
 * baseline. Require 20+ initially seen qualifying weeks, followed by two
 * disjoint chronological blocks (12 each, rolling predictions), both with sufficient
 * hit/miss variation, Brier gain and coarse calibration-in-the-large check.
 * This is a screening diagnostic, not proof of calibration or statistical
 * significance. No confidence interval assuming independent weeks is reported.
 */
export function forecastWeeklyOutcome(outcomes: readonly boolean[]): WeeklyForecast {
  const sample = outcomes.slice(-WEEKLY_GOAL_WEEKS);
  if (sample.length < WEEKLY_GOAL_MIN_WEEKS) {
    return { trainingWeeks: 0, blocks: [], probability: null, reason: "insufficient" };
  }
  const trainingWeeks = sample.length - 2 * WEEKLY_GOAL_TEST_BLOCK;
  const first = backtestBlock(sample, trainingWeeks, trainingWeeks + WEEKLY_GOAL_TEST_BLOCK);
  const second = backtestBlock(sample, trainingWeeks + WEEKLY_GOAL_TEST_BLOCK, sample.length);
  const blocks = [first, second];
  const result = (reason: ForecastReason): WeeklyForecast => ({
    trainingWeeks, blocks, reason,
    probability: reason === "passed" ? smoothedRate(sample.slice(-WEEKLY_GOAL_RECENT)) : null,
  });
  if (blocks.some(block => block.hits < WEEKLY_GOAL_MIN_OUTCOMES || block.count - block.hits < WEEKLY_GOAL_MIN_OUTCOMES)) return result("unbalanced");
  if (blocks.some(block => block.baselineBrier - block.modelBrier < WEEKLY_GOAL_MIN_GAIN)) return result("noGain");
  if (blocks.some(block => block.calibrationGap > WEEKLY_GOAL_MAX_CALIBRATION_GAP)) return result("calibration");
  return result("passed");
}

export type WeeklyGoalTarget = {
  thresholdMs: number;
  hits: number;
  recentHits: number;
  recentWeeks: number;
  forecast: WeeklyForecast;
};
export type WeeklyGoalEvidence = {
  weeks: WeeklyGoalWeek[];
  next: Week;
  qualifyingWeeks: number;
  activeWeeks: number;
  attempts: number;
  dnf: number;
  targets: WeeklyGoalTarget[];
};

/** Historical recorded attainment of >=1 strict WCA Sub-X Ao5 in a week with
 * >=10 eligible attempts. No/low-practice weeks are NOT misses. Any future
 * estimate is conditional on the upcoming full week qualifying similarly.
 */
export function buildWeeklyGoalEvidence(
  entries: readonly SolveHistoryEntry[], sessions: readonly SolveSession[], sessionId: string,
  now = Date.now(),
): WeeklyGoalEvidence | null {
  const calendar = completedGoalWeeks(now);
  if (!calendar) return null;
  const weeks = scopedWeekEvidence(entries, sessions, sessionId, calendar.weeks);
  const qualifying = weeks.filter(week => week.attempts >= WEEKLY_GOAL_MIN_ATTEMPTS);
  const targets = WEEKLY_GOAL_TARGETS_MS.map(thresholdMs => {
    const outcomes = qualifying.map(week => week.bestAo5Ms !== null && week.bestAo5Ms < thresholdMs);
    const recent = outcomes.slice(-WEEKLY_GOAL_RECENT);
    return {
      thresholdMs, hits: outcomes.filter(Boolean).length, recentHits: recent.filter(Boolean).length,
      recentWeeks: recent.length, forecast: forecastWeeklyOutcome(outcomes),
    };
  });
  return {
    weeks, next: calendar.next, qualifyingWeeks: qualifying.length,
    activeWeeks: weeks.filter(week => week.attempts > 0).length,
    attempts: weeks.reduce((sum, week) => sum + week.attempts, 0),
    dnf: weeks.reduce((sum, week) => sum + week.dnf, 0), targets,
  };
}
