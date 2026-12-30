import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { Button, buttonClass } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PageHeader, pageContainerClass, StatTile } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { CoachCaseCard, CoachGoalCard, CoachPlan, buildCoachAnalysis, COACH_PHASE_REFERENCE, COACH_MIN_TREND_SAMPLES, COACH_MIN_PHASE_SAMPLES, type CoachCaseInsights, type CoachGoalTarget, readCoachGoal } from "@/features/coach";
import { ACCOUNT_DATA_OWNER_CHANGED_EVENT } from "@/lib/accountData";
import { useResolvedDirectPracticeEntries } from "@/features/coach/lib/useResolvedDirectPracticeEntries";
import { coachTimerOwner } from "@/lib/coachTimerLink";
import { CFOP_CLOUD_APPLIED_EVENT, CFOP_CLOUD_SYNC_EVENT } from "@/lib/cloudSyncSignal";
import { formatSolveTime, readSolveHistory, SOLVE_HISTORY_TRIMMED_EVENT } from "@/lib/solveHistory";
import { SOLVE_HISTORY_RESTORED_EVENT } from "@/lib/solveHistoryEvents";
import { readStoredSessions } from "@/lib/solveSessions";
import { formatNumber, localeOf } from "@/lib/locale";

const readData = () => ({ entries: readSolveHistory(), sessions: readStoredSessions(), owner: coachTimerOwner() });
const numberOfMs = (ms: number | null) => ms === null ? "—" : formatSolveTime(ms);

/** Local, read-only coaching dashboard. Uses the same history and sync events as the timer. */
export default function Coach() {
  const { t, language } = useLanguage();
  const [data, setData] = useState(readData);
  const [goalSelection, setGoalSelection] = useState<{target: CoachGoalTarget | null; persisted: boolean}>(()=>({target:readCoachGoal(),persisted:true}));
  const onGoalChange = useCallback((target: CoachGoalTarget | null, persisted: boolean) => setGoalSelection({target,persisted}), []);
  const [caseReport, setCaseReport] = useState<{snapshot: typeof data; result: CoachCaseInsights | null} | null>(null);
  const onInsights = useCallback((result: CoachCaseInsights | null) => {
    setCaseReport(previous => previous?.snapshot === data && previous.result === result ? previous : {snapshot:data,result});
  }, [data]);
  const refresh = useCallback(() => setData(readData()), []);
  useEffect(() => {
    const events = [ACCOUNT_DATA_OWNER_CHANGED_EVENT, CFOP_CLOUD_APPLIED_EVENT, CFOP_CLOUD_SYNC_EVENT, SOLVE_HISTORY_RESTORED_EVENT, SOLVE_HISTORY_TRIMMED_EVENT, "storage", "focus"];
    events.forEach(event => window.addEventListener(event, refresh));
    return () => events.forEach(event => window.removeEventListener(event, refresh));
  }, [refresh]);
  const now = useMemo(() => Date.now(), [data]);
  const evidence = useResolvedDirectPracticeEntries(data.entries,data.sessions,now);
  const analysis = useMemo(() => evidence.state === "ready" ? buildCoachAnalysis(evidence.entries, data.sessions, now) : null, [evidence, data.sessions, now]);
  const { solveCount, validCount, meanMs, dnfCount, plusTwoCount, recentMeanMs, priorMeanMs, recentValidCount, priorValidCount, phaseSampleCount, phases } = analysis ?? buildCoachAnalysis([],[],now);
  const phaseSourceCounts = analysis?.phaseSourceCounts;
  const showSourceBreakdown = phaseSourceCounts && (phaseSourceCounts.other > 0 ||
    (phaseSourceCounts.manual > 0 && phaseSourceCounts.smartcube > 0));
  const locale = localeOf(language);
  const percent = (value: number) => formatNumber(value, locale, { style: "percent", maximumFractionDigits: 1 });
  const count = (value: number) => formatNumber(value, locale);
  const delta = recentMeanMs !== null && priorMeanMs !== null && recentValidCount >= COACH_MIN_TREND_SAMPLES && priorValidCount >= COACH_MIN_TREND_SAMPLES ? recentMeanMs - priorMeanMs : null;
  const trend = delta === null ? t("coach.trendLow") : Math.abs(delta) < 10 ? t("coach.trendSame")
    : t(delta < 0 ? "coach.trendFaster" : "coach.trendSlower", { value: formatSolveTime(Math.abs(delta)) });
  const withholding = evidence.state !== "ready" ? <p role="status" className="m-0 text-sm text-muted">{t(`coach.directEvidence.${evidence.state}`)}</p> : null;
  return (
    <div className={pageContainerClass("default", "flex flex-col gap-5")}>
      <PageHeader title={t("coach.title")} description={t("coach.subtitle")} mobileDescription className="mb-1" />
      <p className="m-0 text-center text-sm text-muted">{t("coach.scope")}</p>
      <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <CoachPlan analysis={analysis} entries={data.entries} measuredEntries={evidence.state === "ready" ? evidence.entries : undefined} sessions={data.sessions} now={now} owner={data.owner} caseInsights={caseReport?.snapshot === data ? caseReport.result : null} goalSelection={goalSelection} onRefreshHistory={refresh} />
        <Card padded className="flex min-w-0 flex-col gap-3">
          <h2 className="text-lg font-semibold text-ink">{t("coach.summary")}</h2>
          {analysis ? <div className="grid grid-cols-2 gap-3">
            <StatTile label={t("coach.solves")} value={count(solveCount)} detail={t("coach.valid", { count: count(validCount) })} />
            <StatTile label={t("coach.mean")} value={numberOfMs(meanMs)} detail={t("coach.meanRule")} />
            <StatTile label={t("coach.dnf")} value={count(dnfCount)} />
            <StatTile label={t("coach.plusTwo")} value={count(plusTwoCount)} />
          </div> : <>{withholding}{evidence.state === "error" ? <Button variant="soft" onClick={evidence.retry}>{t("coach.directEvidence.retry")}</Button> : null}</>}
          <Link href="/history" className={`${buttonClass("outline")} self-start`}>{t("coach.openHistory")}</Link>
        </Card>
      </div>
      <div className="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-5">
          <CoachGoalCard evidenceState={evidence.state} entries={evidence.state === "ready" ? evidence.entries : data.entries} sessions={data.sessions} now={now} onGoalChange={onGoalChange} />
          <Card padded className="flex min-w-0 flex-col gap-3">
            <h2 className="text-lg font-semibold text-ink">{t("coach.trend")}</h2>
            {analysis ? <>
            <div className="grid grid-cols-2 gap-3">
              <StatTile label={t("coach.recent")} value={numberOfMs(recentMeanMs)} detail={t("coach.valid", { count: count(recentValidCount) })} />
              <StatTile label={t("coach.prior")} value={numberOfMs(priorMeanMs)} detail={t("coach.valid", { count: count(priorValidCount) })} />
            </div>
            <p className="m-0 text-sm text-muted leading-relaxed">{trend}</p>
            </> : withholding}
          </Card>
        </div>
        <Card padded className="flex min-w-0 flex-col gap-3">
          <h2 className="text-lg font-semibold text-ink">{t("coach.phaseTitle")}</h2>
          {analysis ? <>
          <p className="m-0 text-sm leading-relaxed text-muted">{t("coach.phaseCoverage", { count: count(phaseSampleCount), valid: count(validCount) })}</p>
          {phases.length ? (
            <ul className="m-0 flex list-none flex-col gap-3 p-0">
              {phases.map(phase => (
                <li key={phase.phase} className="flex flex-col gap-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm">
                    <strong className="text-ink">{phase.phase}</strong>
                    <span className="tabular-nums text-ink">{numberOfMs(phase.meanMs)} · {percent(phase.share)}</span>
                    <span className="text-xs text-muted">{t("coach.phaseRef", { value: percent(COACH_PHASE_REFERENCE[phase.phase]) })}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(0, Math.min(1, phase.share)) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          ) : <p className="m-0 text-sm text-muted">{t("coach.phaseNone")}</p>}
          {phaseSampleCount > 0 && phaseSourceCounts ? (
            <p className="m-0 text-xs leading-relaxed text-muted">{t("coach.phaseSourceCoverage", {
              manual: count(phaseSourceCounts.manual), smartcube: count(phaseSourceCounts.smartcube), other: count(phaseSourceCounts.other),
            })}</p>
          ) : null}
          {showSourceBreakdown ? (
            <>
              <p className="m-0 text-xs leading-relaxed text-muted">{t("coach.phaseSourcePooled")}</p>
              {(["manual", "smartcube"] as const).map(method => {
                if (!phaseSourceCounts[method]) return null;
                const group = analysis.phaseByMethod.find(item => item.method === method);
                const methodName = t(`coach.cycle.method.${method}`);
                return <p key={method} className="m-0 break-words text-sm text-muted">{group
                  ? t("coach.phaseSourceSummary", {
                      method: methodName, count: count(group.count),
                      phases: group.phases.map(phase => `${phase.phase} ${numberOfMs(phase.meanMs)} (${percent(phase.share)})`).join(" · "),
                    })
                  : t("coach.phaseSourceLow", { method: methodName, count: count(phaseSourceCounts[method]), min: count(COACH_MIN_PHASE_SAMPLES) })}</p>;
              })}
            </>
          ) : null}
          {phaseSampleCount > 0 && phaseSampleCount < COACH_MIN_PHASE_SAMPLES ? <p className="m-0 text-sm text-muted">{t("coach.phaseLow")}</p> : null}
          <p className="m-0 text-xs leading-relaxed text-muted">{t("coach.phaseBaseline")}</p>
          </> : withholding}
        </Card>
      </div>
      <CoachCaseCard entries={data.entries} sessions={data.sessions} now={now} onInsights={onInsights} />
      <p className="m-0 text-center text-xs leading-relaxed text-muted">{t("coach.privacy")}</p>
    </div>
  );
}
