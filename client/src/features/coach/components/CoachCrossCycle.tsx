import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/Button";
import { useLanguage } from "@/contexts/LanguageContext";
import { clearCoachTimerRequest, createCoachTimerPath } from "@/lib/coachTimerLink";
import { formatNumber, localeOf } from "@/lib/locale";
import { formatSolveTime, type SolveHistoryEntry } from "@/lib/solveHistory";
import type { SolveSession } from "@/lib/solveSessions";
import { crossPracticeKey, ownerCanAccessCrossPractice, readCrossPractice, type CrossPracticeAttempt } from "../lib/coachCrossPractice";
import { COACH_DRILL_COUNT, COACH_REMEASURE_COUNT } from "../lib/coachDrillCycle";
import { buildCrossCycleProgress, readCrossCycle, writeCrossCycle, type CrossCycle } from "../lib/coachCrossCycle";

const actionClass = "!min-h-[48px] !whitespace-normal !transition-none";

export function CoachCrossCycleCard({ storageKey, practice, entries, sessions, busy }: {
  storageKey: string;
  practice: readonly CrossPracticeAttempt[];
  entries: readonly SolveHistoryEntry[];
  sessions: readonly SolveSession[];
  busy: boolean;
}) {
  const { t, language } = useLanguage();
  const [, navigate] = useLocation();
  const [cycle, setCycle] = useState(() => readCrossCycle(storageKey));
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const refresh = () => { setCycle(readCrossCycle(storageKey)); setFailed(false); };
    window.addEventListener("storage", refresh);
    window.addEventListener("focus", refresh);
    return () => { window.removeEventListener("storage", refresh); window.removeEventListener("focus", refresh); };
  }, [storageKey]);

  const progress = cycle ? buildCrossCycleProgress(practice, entries, sessions, cycle, Date.now()) : null;
  const count = (n: number) => formatNumber(n, localeOf(language));
  const ownerMatches = () => storageKey === crossPracticeKey() && ownerCanAccessCrossPractice(storageKey);
  const persist = (next: CrossCycle | null) => {
    if (!writeCrossCycle(storageKey, cycle, next)) {
      setFailed(true);
      return false;
    }
    setCycle(next);
    setFailed(false);
    return true;
  };
  const begin = () => {
    if (busy || cycle || !ownerMatches()) return;
    try { persist({ id: crypto.randomUUID(), startedAt: Date.now(), remeasureAt: null }); }
    catch { setFailed(true); }
  };
  const remeasure = () => {
    if (busy || !cycle || !ownerMatches()) return;
    // Re-read attempts and the cycle at action time, rather than trusting a
    // stale rendered count or an obsolete cycle from another tab.
    const current = readCrossCycle(storageKey);
    if (JSON.stringify(current) !== JSON.stringify(cycle)) { setFailed(true); return; }
    const latest = buildCrossCycleProgress(readCrossPractice(storageKey), entries, sessions, cycle, Date.now());
    if (!latest || latest.practiceValid < COACH_DRILL_COUNT) { setFailed(true); return; }
    const path = createCoachTimerPath("remeasure");
    if (!path) { setFailed(true); return; }
    if (cycle.remeasureAt === null && !persist({ ...cycle, remeasureAt: Date.now() })) {
      clearCoachTimerRequest(path.slice(path.indexOf("?")));
      return;
    }
    setFailed(false);
    navigate(path);
  };

  return (
    <section aria-label={t("coach.crossCycle.title")} className="flex min-w-0 flex-col gap-2">
      <h4 className="m-0 text-sm font-semibold text-ink">{t("coach.crossCycle.title")}</h4>
      {!cycle || !progress ? (
        <>
          <p className="m-0 text-sm text-muted">{t("coach.crossCycle.intro", { practice: count(COACH_DRILL_COUNT), remeasure: count(COACH_REMEASURE_COUNT) })}</p>
          <Button className={`${actionClass} self-start`} variant="soft" disabled={busy} onClick={begin}>{t("coach.crossCycle.start")}</Button>
        </>
      ) : (
        <>
          <p role="status" className="m-0 text-sm text-ink">{t("coach.crossCycle.progress", { valid: count(progress.practiceValid), target: count(COACH_DRILL_COUNT), attempts: count(progress.practiceAttempts) })}</p>
          <p className="m-0 text-xs text-muted">{t("coach.crossCycle.evidence")}</p>
          {progress.practiceValid < COACH_DRILL_COUNT ? (
            cycle.remeasureAt !== null ? <><p className="m-0 text-sm text-muted">{t("coach.cycle.evidenceChanged")}</p>
              <Button variant="soft" className={`${actionClass} self-start`} disabled={busy} onClick={() => persist({ ...cycle, remeasureAt: null })}>{t("coach.crossCycle.resume")}</Button></> : null
          ) : cycle.remeasureAt === null ? (
            <Button className={`${actionClass} self-start`} variant="primary" disabled={busy} onClick={remeasure}>{t("coach.crossCycle.startMeasure")}</Button>
          ) : (
            <>
              <p role="status" className="m-0 text-sm text-ink">{t("coach.cycle.measureCount", { count: count(progress.afterValid), target: count(COACH_REMEASURE_COUNT) })}</p>
              <p className="m-0 text-xs text-muted">{t("coach.crossCycle.measureRule")}</p>
              {progress.phaseComparisons.length ? progress.phaseComparisons.map(comparison => (
                <p key={comparison.method} className="m-0 text-sm text-ink">{t("coach.cycle.phaseCompare", {
                  phase: "Cross", method: t(`coach.cycle.method.${comparison.method}`),
                  before: formatSolveTime(comparison.beforeMs), after: formatSolveTime(comparison.afterMs),
                  beforeCount: count(comparison.beforeCount), afterCount: count(comparison.afterCount),
                })}</p>
              )) : <p className="m-0 text-sm text-muted">{t("coach.cycle.phaseUnknown", {
                before: count(progress.beforePhaseCount), after: count(progress.afterPhaseCount),
              })}</p>}
              <p className="m-0 text-xs text-muted">{t("coach.cycle.noCausation")}</p>
              <Button variant="primary" className={`${actionClass} self-start`} disabled={busy} onClick={remeasure}>{t("coach.crossCycle.resumeMeasure")}</Button>
            </>
          )}
          <Button variant="ghost" className={`${actionClass} self-start`} disabled={busy} onClick={() => persist(null)}>{t("coach.crossCycle.end")}</Button>
        </>
      )}
      {failed && <p role="status" className="m-0 text-sm text-muted">{t("coach.crossCycle.failed")}</p>}
    </section>
  );
}
