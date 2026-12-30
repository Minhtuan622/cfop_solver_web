import { useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { Button, buttonClass } from "@/components/ui/Button";
import { useLanguage } from "@/contexts/LanguageContext";
import { clearCoachTimerRequest, coachTimerOwner, createCoachTimerPath, isCoachTargetCase } from "@/lib/coachTimerLink";
import { formatNumber, localeOf } from "@/lib/locale";
import { readSolveHistory, type SolveHistoryEntry } from "@/lib/solveHistory";
import { readStoredSessions, type SolveSession } from "@/lib/solveSessions";
import { COACH_WINDOW_DAYS, type CoachAnalysis } from "../lib/coachAnalysis";
import type { CoachCaseInsights } from "../lib/coachCaseInsights";
import { buildCoachGoalProgress, type CoachGoalTarget } from "../lib/coachGoals";
import { buildCoachDrillProgress, COACH_DRILL_COUNT, COACH_REMEASURE_COUNT, isCoachDrillPhase, measureCoachPhaseRemeasurement } from "../lib/coachDrillCycle";
import { readCoachDrill, writeCoachDrillIfCurrent } from "../lib/coachDrillPreference";
import { buildCrossCycleProgress, readCrossCycle } from "../lib/coachCrossCycle";
import { ownerCanAccessCrossPractice, readCrossPractice } from "../lib/coachCrossPractice";
import { COACH_PLAN_CHANGED } from "../lib/coachPlanSignal";
import { buildWeeklyPlan, type WeeklyCycle } from "../lib/coachWeeklyPlan";

const phaseNames = { cross:"Cross", f2l:"F2L", oll:"OLL", pll:"PLL" } as const;
const inCoachWindow = (entry: SolveHistoryEntry, clock: number) =>
  entry.createdAt >= clock - COACH_WINDOW_DAYS * 86_400_000 && entry.createdAt <= clock;

export function CoachWeeklyPlan({ analysis, entries, snapshotEntries, sessions, now, owner, drillKey, crossKey, caseInsights, goalSelection, onRefreshHistory }: {
  analysis: CoachAnalysis;
  entries: readonly SolveHistoryEntry[];
  snapshotEntries: readonly SolveHistoryEntry[];
  sessions: readonly SolveSession[];
  now: number;
  owner: string;
  drillKey: string;
  crossKey: string;
  caseInsights: CoachCaseInsights | null;
  goalSelection: { target: CoachGoalTarget | null; persisted: boolean };
  onRefreshHistory?: () => void;
}) {
  const { t, language }=useLanguage();
  const [,navigate]=useLocation();
  const [,refresh]=useState(0);
  const [startChanged,setStartChanged]=useState(false);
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
  // A tracked exact-case start is an optional action only for the current
  // weekly priority. The cycle itself remains scoped to the whole phase.
  const exact = action.kind === "focus" && !needsBaseline && !drill && !cross &&
    isCoachDrillPhase(action.phase) && isCoachTargetCase(action.phase, action.caseId)
    ? { phase: action.phase, id: action.caseId } : null;
  const beginExact = () => {
    if (!exact) return;
    const fail = () => { setStartChanged(true); onRefreshHistory?.(); refresh(value=>value+1); };
    const startedAt = Date.now();
    if (owner !== coachTimerOwner() || !ownerCanAccessCrossPractice(crossKey) ||
      readCoachDrill(drillKey) || readCrossCycle(crossKey)) { fail(); return; }
    const latestEntries = readSolveHistory(), latestSessions = readStoredSessions();
    // readSolveHistory reuses the normalized entry objects while raw storage
    // is unchanged. A fresh or different snapshot must recompute case evidence.
    if (latestEntries.length !== snapshotEntries.length ||
      latestEntries.some((entry,index)=>entry !== snapshotEntries[index]) ||
      JSON.stringify(latestSessions) !== JSON.stringify(sessions) || startedAt < now ||
      latestEntries.some(entry=>inCoachWindow(entry,now)!==inCoachWindow(entry,startedAt))) {
      fail(); return;
    }
    // Re-evaluate the baseline at the instant of start using the resolved
    // measured cohort of this verified unchanged snapshot.
    const baselineNow = measureCoachPhaseRemeasurement(entries,latestSessions,phaseNames[exact.phase],startedAt,null,false,startedAt).phaseCounts;
    if (Math.max(baselineNow.manual.before, baselineNow.smartcube.before) < COACH_REMEASURE_COUNT) { fail(); return; }
    const path = createCoachTimerPath(exact.phase,exact.id);
    if (!path) { fail(); return; }
    if (!writeCoachDrillIfCurrent(drillKey,null,{phase:exact.phase,startedAt,remeasureAt:null})) {
      clearCoachTimerRequest(path.slice(path.indexOf("?")));
      fail(); return;
    }
    setStartChanged(false);
    navigate(path);
  };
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
      {exact?<Button variant="soft" className="!min-h-[48px] !whitespace-normal !transition-none self-start" onClick={beginExact}>{t("coach.weekly.startCase",{id:exact.id})}</Button>:null}
      {startChanged?<p className="m-0 text-sm text-muted" role="alert">{t("coach.weekly.startChanged")}</p>:null}
      {goalText?<p className="m-0 text-sm text-muted">{[goalText,goalHits,goalMean].filter(Boolean).join(" ")}</p>:null}
      {!goalSelection.persisted && <p className="m-0 text-xs text-muted">{t("coach.weekly.goalTemporary")}</p>}
      <p className="m-0 text-xs text-muted">{t("coach.weekly.scope")}</p>
    </section>
  );
}
