import type { CoachCaseInsights } from "./coachCaseInsights";
import { COACH_MIN_VALID_SOLVES, COACH_MIN_PHASE_SAMPLES, type CoachAnalysis } from "./coachAnalysis";
import { COACH_DRILL_COUNT, COACH_REMEASURE_COUNT, type CoachDrillProgress, type CoachDrillPhase } from "./coachDrillCycle";
import { COACH_GOAL_HIT_RATE, COACH_GOAL_MIN_ATTEMPTS, type CoachGoalTarget, type CoachGoalWeek } from "./coachGoals";

export type WeeklyPhase = CoachDrillPhase | "cross";
type MeasurementMethod = "manual" | "smartcube";
export type WeeklyCycle = { phase: WeeklyPhase; startedAt: number; remeasureAt: number | null; progress: CoachDrillProgress };

export type WeeklyAction =
  | { kind: "practice"; phase: WeeklyPhase; remaining: number }
  | { kind: "remeasure"; phase: WeeklyPhase; method: MeasurementMethod; remaining: number; started: boolean }
  | { kind: "review"; phase: WeeklyPhase }
  | { kind: "recover"; phase: WeeklyPhase; remaining: number }
  | { kind: "collect" | "measure"; remaining: number }
  | { kind: "penalty" | "consistency" }
  | { kind: "focus"; phase: WeeklyPhase; caseId?: string };
type WeeklyGoalBlockers = { hits: { actual: number; required: number; total: number } | null; mean: "missing" | "notBelow" | null };
export type WeeklyPlan = {
  action: WeeklyAction;
  goal: { target: CoachGoalTarget; remaining: number; met: boolean; blockers?: WeeklyGoalBlockers } | null;
};

function cycleAction(cycle: WeeklyCycle): { action: WeeklyAction; rank: number } {
  const { phase, progress, remeasureAt } = cycle;
  const methods = (["manual","smartcube"] as const).map(method => ({method,...progress.phaseCounts[method]}));
  const eligible = methods.filter(item => item.before >= COACH_REMEASURE_COUNT)
    .sort((a,b)=>b.after-a.after || b.before-a.before || a.method.localeCompare(b.method));
  // No number of later solves can repair a missing *earlier* same-method baseline.
  // Don't pressure users to continue an unmeasurable experiment; offer recovery.
  if (!eligible.length) {
    return { action:{kind:"recover",phase,remaining:COACH_REMEASURE_COUNT},rank:4 };
  }
  if (progress.practiceValid < COACH_DRILL_COUNT) {
    return {action:{kind:"practice",phase,remaining:COACH_DRILL_COUNT-progress.practiceValid},rank:2};
  }
  if (progress.phaseComparison) return {action:{kind:"review",phase},rank:3};
  const method = eligible[0];
  return {action:{kind:"remeasure",phase,method:method.method,remaining:Math.max(1,COACH_REMEASURE_COUNT-method.after),started:remeasureAt!==null},
    rank:remeasureAt!==null?0:1};
}

export function buildWeeklyPlan(
  analysis: CoachAnalysis,
  cycles: readonly WeeklyCycle[],
  goal: { target: CoachGoalTarget; recent: CoachGoalWeek } | null,
  caseInsights: CoachCaseInsights | null,
): WeeklyPlan {
  const active = cycles.map(cycle=>({...cycleAction(cycle), startedAt:cycle.startedAt,phase:cycle.phase}))
    .sort((a,b)=>a.rank-b.rank || a.startedAt-b.startedAt || a.phase.localeCompare(b.phase))[0];
  let action: WeeklyAction;
  if (active) action = active.action;
  else if (analysis.recommendation==="collect") action={kind:"collect",remaining:Math.max(1,COACH_MIN_VALID_SOLVES-analysis.validCount)};
  else if (analysis.recommendation==="measure") action={kind:"measure",remaining:Math.max(1,COACH_MIN_PHASE_SAMPLES-analysis.phaseSampleCount)};
  else if (analysis.recommendation==="penalty" || analysis.recommendation==="consistency") action={kind:analysis.recommendation};
  else {
    const phase=analysis.recommendation;
    const caseId=phase==="f2l" ? caseInsights?.f2l?.priorities[0]?.id
      : phase==="oll" || phase==="pll" ? caseInsights?.priorities.find(item=>item.family===phase)?.id : undefined;
    action={kind:"focus",phase,...(caseId?{caseId}:{})};
  }
  const summary: WeeklyPlan["goal"] = goal ? {
    target: goal.target,
    remaining: Math.max(0, COACH_GOAL_MIN_ATTEMPTS - goal.recent.attemptCount),
    met: goal.recent.met,
  } : null;
  if (summary && goal && summary.remaining === 0 && !summary.met) {
    const { recent, target } = goal;
    summary.blockers = {
      hits: recent.hitRate === null || recent.hitRate < COACH_GOAL_HIT_RATE
        ? { actual: recent.underCount, required: Math.ceil(COACH_GOAL_HIT_RATE * recent.attemptCount), total: recent.attemptCount } : null,
      mean: recent.meanMs === null ? "missing" : recent.meanMs >= target ? "notBelow" : null,
    };
  }
  return { action, goal: summary };
}
