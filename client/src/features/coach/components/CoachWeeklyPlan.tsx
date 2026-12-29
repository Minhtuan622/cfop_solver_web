import { useEffect, useState } from "react";
import { Link } from "wouter";
import { buttonClass } from "@/components/ui/Button";
import { useLanguage } from "@/contexts/LanguageContext";
import { coachTimerOwner } from "@/lib/coachTimerLink";
import { formatNumber, localeOf } from "@/lib/locale";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import type { SolveSession } from "@/lib/solveSessions";
import type { CoachAnalysis } from "../lib/coachAnalysis";
import type { CoachCaseInsights } from "../lib/coachCaseInsights";
import { buildCoachGoalProgress, type CoachGoalTarget } from "../lib/coachGoals";
import { buildCoachDrillProgress, COACH_DRILL_COUNT, COACH_REMEASURE_COUNT, measureCoachPhaseRemeasurement } from "../lib/coachDrillCycle";
import { readCoachDrill } from "../lib/coachDrillPreference";
import { buildCrossCycleProgress, readCrossCycle } from "../lib/coachCrossCycle";
import { readCrossPractice } from "../lib/coachCrossPractice";
import { COACH_PLAN_CHANGED } from "../lib/coachPlanSignal";
import { buildWeeklyPlan, type WeeklyCycle } from "../lib/coachWeeklyPlan";

const phaseNames = { cross:"Cross", f2l:"F2L", oll:"OLL", pll:"PLL" } as const;

export function CoachWeeklyPlan({ analysis, entries, sessions, now, owner, drillKey, crossKey, caseInsights, goalSelection }: {
  analysis: CoachAnalysis;
  entries: readonly SolveHistoryEntry[];
  sessions: readonly SolveSession[];
  now: number;
  owner: string;
  drillKey: string;
  crossKey: string;
  caseInsights: CoachCaseInsights | null;
  goalSelection: { target: CoachGoalTarget | null; persisted: boolean };
}) {
  const { t, language }=useLanguage();
  const [,refresh]=useState(0);
  useEffect(()=>{
    const update=()=>refresh(value=>value+1);
    const events=[COACH_PLAN_CHANGED,"storage","focus"];
    events.forEach(event=>window.addEventListener(event,update));
    return ()=>events.forEach(event=>window.removeEventListener(event,update));
  },[]);
  // Do not combine a new owner's local cycle with an old history snapshot.
  if(owner!==coachTimerOwner())return (
    <section aria-label={t("coach.weekly.title")} className="rounded-panel bg-surface-2 p-3">
      <h3 className="m-0 text-sm font-semibold text-ink">{t("coach.weekly.title")}</h3>
      <p className="m-0 text-sm text-muted" role="status">{t("coach.weekly.refresh")}</p>
    </section>
  );
  // Goal evidence shares the parent history clock; same-tab cycle actions remain live.
  const cycleNow=Date.now();
  const cycles:WeeklyCycle[]=[];
  const drill=readCoachDrill(drillKey);
  if(drill)cycles.push({...drill,progress:buildCoachDrillProgress(entries,sessions,drill,cycleNow)});
  const cross=readCrossCycle(crossKey);
  if(cross){
    const progress=buildCrossCycleProgress(readCrossPractice(crossKey),entries,sessions,cross,cycleNow);
    if(progress)cycles.push({...cross,phase:"cross",progress});
  }
  const target=goalSelection.target;
  const goal=target?{target,recent:buildCoachGoalProgress(entries,sessions,target,now).recent}:null;
  const plan=buildWeeklyPlan(analysis,cycles,goal,caseInsights);
  const {action}=plan;
  // A new measured cycle can only compare phases if its prior seven-day
  // baseline already has enough complete samples from a single method.
  const baseline = action.kind === "focus"
    ? measureCoachPhaseRemeasurement(entries, sessions, phaseNames[action.phase], now, null, false, now).phaseCounts
    : null;
  const baselineMethod = baseline && baseline.smartcube.before > baseline.manual.before ? "smartcube" : "manual";
  const baselineCount = baseline?.[baselineMethod].before ?? 0;
  const needsBaseline = baseline !== null && baselineCount < COACH_REMEASURE_COUNT;
  const count=(n:number)=>formatNumber(n,localeOf(language));
  const phase="phase" in action?phaseNames[action.phase]:"";
  const next = needsBaseline ? t("coach.weekly.prepareBaseline", {
      phase, count: count(COACH_REMEASURE_COUNT - baselineCount),
      have: count(baselineCount), total: count(COACH_REMEASURE_COUNT), method: t(`coach.cycle.method.${baselineMethod}`),
    })
    : action.kind==="practice" ? t("coach.weekly.practice",{phase,count:count(action.remaining)})
    : action.kind==="remeasure" ? t(action.started?"coach.weekly.continueMeasure":"coach.weekly.beginMeasure",{phase,count:count(action.remaining),method:t(`coach.cycle.method.${action.method}`)})
    : action.kind==="recover" ? t("coach.weekly.recover",{phase,count:count(action.remaining)})
    : action.kind==="review" ? t("coach.weekly.review",{phase})
    : action.kind==="collect" ? t("coach.weekly.collect",{count:count(action.remaining)})
    : action.kind==="measure" ? t("coach.weekly.measure",{count:count(action.remaining)})
    : action.kind==="focus" ? t(action.caseId?"coach.weekly.focusCase":"coach.weekly.focus",{
      phase,id:action.caseId??"",practice:count(COACH_DRILL_COUNT),measure:count(COACH_REMEASURE_COUNT)})
    : t(action.kind==="penalty"?"coach.weekly.penalty":"coach.weekly.consistency");
  const goalText=plan.goal===null?null:plan.goal.remaining>0
    ? t("coach.weekly.goalMore",{target:`Sub-${plan.goal.target/1000}`,count:count(plan.goal.remaining)})
    : t(plan.goal.met?"coach.weekly.goalMet":"coach.weekly.goalNotMet",{target:`Sub-${plan.goal.target/1000}`});
  const needs=plan.goal?.blockers;
  const goalHits=needs?.hits?t("coach.weekly.goalHits",{
    hit:count(needs.hits.actual),total:count(needs.hits.total),required:count(needs.hits.required),
  }):null;
  const goalMean=needs?.mean?t(needs.mean==="missing"?"coach.weekly.goalMeanMissing":"coach.weekly.goalMeanNotBelow"):null;
  return (
    <section aria-label={t("coach.weekly.title")} className="flex min-w-0 flex-col gap-2 rounded-panel bg-surface-2 p-3 sm:p-4">
      <h3 className="m-0 text-sm font-semibold text-ink">{t("coach.weekly.title")}</h3>
      <p className="m-0 text-sm font-medium leading-relaxed text-ink" role="status">{next}</p>
      {cycles.length>0?<p className="m-0 text-xs text-muted">{t("coach.weekly.keepCycle")}</p>:null}
      {action.kind==="focus"&&action.caseId?<Link href={`/learn/review?lane=cfop&case=${encodeURIComponent(action.caseId)}`}
        className={`${buttonClass("soft")} !min-h-[48px] !whitespace-normal !transition-none self-start`}>{t("coach.weekly.openCase",{id:action.caseId})}</Link>:null}
      {goalText?<p className="m-0 text-sm text-muted">{[goalText,goalHits,goalMean].filter(Boolean).join(" ")}</p>:null}
      {!goalSelection.persisted && <p className="m-0 text-xs text-muted">{t("coach.weekly.goalTemporary")}</p>}
      <p className="m-0 text-xs text-muted">{t("coach.weekly.scope")}</p>
    </section>
  );
}
