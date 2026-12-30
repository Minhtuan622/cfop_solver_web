import { useEffect, useMemo, useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/Button";
import { useLanguage } from "@/contexts/LanguageContext";
import { clearCoachTimerRequest, createCoachTimerPath, type CoachTimerSetup } from "@/lib/coachTimerLink";
import { formatNumber, localeOf } from "@/lib/locale";
import { formatSolveTime, readSolveHistory, type SolveHistoryEntry } from "@/lib/solveHistory";
import { readStoredSessions, type SolveSession } from "@/lib/solveSessions";
import type { CoachRecommendation } from "../lib/coachAnalysis";
import { buildCoachDrillProgress, coachDrillPhaseName, COACH_DRILL_COUNT, COACH_REMEASURE_COUNT, isCoachDrillPhase, type CoachDrillCycle } from "../lib/coachDrillCycle";
import { coachDrillStorageKey, readCoachDrill, writeCoachDrillIfCurrent } from "../lib/coachDrillPreference";

const actionClass = "!min-h-[48px] min-w-0 !transform-none !transition-none";

export function CoachDrillCycleCard({ recommendation, entries, sessions, now, storageKey, onRefreshHistory }: {
  recommendation: CoachRecommendation;
  entries: readonly SolveHistoryEntry[];
  sessions: readonly SolveSession[];
  now: number;
  storageKey: string;
  onRefreshHistory?: () => void;
}) {
  const { t, language } = useLanguage();
  const [, navigate] = useLocation();
  const [cycle, setCycle] = useState(() => readCoachDrill(storageKey));
  const [notice, setNotice] = useState<"storageFailed" | "evidenceChanged" | "cycleChanged" | null>(null);
  useEffect(() => {
    const refresh = (event: StorageEvent) => {
      if (event.key !== storageKey && event.key !== null) return;
      setCycle(readCoachDrill(storageKey));
      setNotice(null);
    };
    const focus = () => { setCycle(readCoachDrill(storageKey)); setNotice(null); };
    window.addEventListener("storage", refresh);
    window.addEventListener("focus", focus);
    return () => { window.removeEventListener("storage", refresh); window.removeEventListener("focus", focus); };
  }, [storageKey]);
  const progress = useMemo(() => cycle === null ? null : buildCoachDrillProgress(entries, sessions, cycle, now), [cycle, entries, sessions, now]);
  const locale = localeOf(language);
  const count = (value: number) => formatNumber(value, locale);
  const phase = cycle?.phase ?? (isCoachDrillPhase(recommendation) ? recommendation : null);
  if (!phase) return null;
  const phaseName = coachDrillPhaseName(phase);
  const checkCurrent = () => {
    if (storageKey !== coachDrillStorageKey()) { setNotice("storageFailed"); return false; }
    const current = readCoachDrill(storageKey);
    if (JSON.stringify(current) === JSON.stringify(cycle)) return true;
    setCycle(current);
    setNotice("cycleChanged");
    onRefreshHistory?.();
    return false;
  };
  const persist = (next: CoachDrillCycle | null) => {
    if (!writeCoachDrillIfCurrent(storageKey, cycle, next)) {
      if (checkCurrent()) setNotice("storageFailed");
      return false;
    }
    setNotice(null);
    setCycle(next);
    return true;
  };
  const openSetup = (setup: CoachTimerSetup, next?: CoachDrillCycle) => {
    // Even a resume (no cycle write) must not create a setup for a stale owner or cycle.
    if (!checkCurrent()) return;
    const path = createCoachTimerPath(setup);
    if (!path) {
      setNotice("storageFailed");
      return;
    }
    if (next && !persist(next)) {
      clearCoachTimerRequest(path.slice(path.indexOf("?")));
      return;
    }
    setNotice(null);
    navigate(path);
  };
  const start = () => openSetup(phase, { phase, startedAt: Date.now(), remeasureAt: null });
  const resumePractice = () => openSetup(phase, cycle && cycle.remeasureAt !== null ? { ...cycle, remeasureAt: null } : undefined);
  const startRemeasure = () => {
    if (!cycle || !checkCurrent()) return;
    // The rendered count can be stale before a queued storage event arrives.
    // Reread actual Timer rows and session metadata before creating a setup.
    const latest = buildCoachDrillProgress(readSolveHistory(), readStoredSessions(), cycle, Date.now());
    if (latest.practiceValid < COACH_DRILL_COUNT) {
      setNotice("evidenceChanged");
      onRefreshHistory?.();
      return;
    }
    openSetup("remeasure", cycle.remeasureAt === null ? { ...cycle, remeasureAt: Date.now() } : undefined);
  };
  const end = () => {
    if (persist(null)) clearCoachTimerRequest();
  };

  return (
    <section className="flex min-w-0 flex-col gap-2 rounded-panel bg-surface-2 p-3" aria-label={t("coach.cycle.title")}>
      <h4 className="m-0 text-sm font-semibold text-ink">{t("coach.cycle.title")}</h4>
      {!cycle || !progress ? (
        <>
          <p className="m-0 text-sm leading-relaxed text-muted">{t("coach.cycle.intro", { phase: phaseName, practice: count(COACH_DRILL_COUNT), remeasure: count(COACH_REMEASURE_COUNT) })}</p>
          <Button variant="primary" className={`self-start ${actionClass}`} onClick={start}>{t("coach.cycle.start", { phase: phaseName })}</Button>
        </>
      ) : (
        <>
          <p className="m-0 text-sm font-semibold text-ink">{t("coach.cycle.active", { phase: phaseName })}</p>
          <p className="m-0 text-sm text-ink" role="status">{t("coach.cycle.practiceCount", {
            valid: count(progress.practiceValid), target: count(COACH_DRILL_COUNT), attempts: count(progress.practiceAttempts),
          })}</p>
          <p className="m-0 text-xs leading-relaxed text-muted">{t("coach.cycle.recordRule")}</p>
          {progress.practiceValid < COACH_DRILL_COUNT ? (
            <>
              {cycle.remeasureAt !== null ? <p className="m-0 text-sm text-muted">{t("coach.cycle.evidenceChanged")}</p> : null}
              <Button variant="primary" className={`self-start ${actionClass}`} onClick={resumePractice}>{t("coach.cycle.resume", { phase: phaseName })}</Button>
            </>
          ) : cycle.remeasureAt === null ? (
            <>
              <p className="m-0 text-sm text-muted">{t("coach.cycle.readyMeasure")}</p>
              <Button variant="primary" className={`self-start ${actionClass}`} onClick={startRemeasure}>{t("coach.cycle.startMeasure")}</Button>
            </>
          ) : (
            <>
              <p className="m-0 text-sm text-ink" role="status">{t("coach.cycle.measureCount", { count: count(progress.afterValid), target: count(COACH_REMEASURE_COUNT) })}</p>
              <p className="m-0 text-xs leading-relaxed text-muted">{t("coach.cycle.measureRule")}</p>
              {progress.afterMeanMs !== null ? (
                <div className="flex flex-col gap-1 text-sm">
                  <p className="m-0 text-ink">{t("coach.cycle.afterMean", { time: formatSolveTime(progress.afterMeanMs), count: count(progress.afterValid) })}</p>
                  {progress.beforeMeanMs === null ? (
                    <p className="m-0 text-muted">{t("coach.cycle.beforeUnknown", { count: count(progress.beforeValid) })}</p>
                  ) : (
                    <p className="m-0 text-muted">{t("coach.cycle.beforeMean", { time: formatSolveTime(progress.beforeMeanMs), count: count(progress.beforeValid) })}</p>
                  )}
                  {progress.phaseComparisons.length ? progress.phaseComparisons.map(comparison => (
                    <p key={comparison.method} className="m-0 text-ink">{t("coach.cycle.phaseCompare", {
                      phase: phaseName, method: t(`coach.cycle.method.${comparison.method}`),
                      before: formatSolveTime(comparison.beforeMs), after: formatSolveTime(comparison.afterMs),
                      beforeCount: count(comparison.beforeCount), afterCount: count(comparison.afterCount),
                    })}</p>
                  )) : (
                    <p className="m-0 text-muted">{t("coach.cycle.phaseUnknown", { before: count(progress.beforePhaseCount), after: count(progress.afterPhaseCount) })}</p>
                  )}
                  <p className="m-0 text-xs text-muted">{t("coach.cycle.noCausation")}</p>
                </div>
              ) : null}
              <Button variant="primary" className={`self-start ${actionClass}`} onClick={startRemeasure}>{t("coach.cycle.resumeMeasure")}</Button>
            </>
          )}
          <Button variant="ghost" className={`self-start ${actionClass}`} onClick={end}>{t("coach.cycle.end")}</Button>
        </>
      )}
      {notice && (notice !== "evidenceChanged" || (progress?.practiceValid ?? 0) < COACH_DRILL_COUNT) ? <p className="m-0 text-sm text-muted" role="status">{t(`coach.cycle.${notice}`)}</p> : null}
    </section>
  );
}
