import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { buttonClass } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { pageContainerClass } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { CFOP_CLOUD_APPLIED_EVENT, CFOP_CLOUD_SYNC_EVENT } from "@/lib/cloudSyncSignal";
import { formatSolveTime, readStoredSolveHistory, SOLVE_HISTORY_TRIMMED_EVENT } from "@/lib/solveHistory";
import { SOLVE_HISTORY_RESTORED_EVENT } from "@/lib/solveHistoryEvents";
import { DEFAULT_SESSION_ID, readStoredSessions } from "@/lib/solveSessions";
import { WeeklyGoalForecastCard } from "./WeeklyGoalForecastCard";
import { ao5EstimateSessions, nextAo5Estimate, NEXT_AO5_MIN_SAMPLE, NEXT_AO5_MAX_SAMPLE, NEXT_AO5_WINDOW_DAYS } from "../lib/nextAo5Estimate";

const readData = () => ({
  entries: readStoredSolveHistory(),
  sessions: readStoredSessions(),
  now: Date.now(),
});

/** Intentionally independent of Results layout, filter and current Timer mode. Read only. */
export function NextAo5EstimateView() {
  const { t } = useLanguage();
  const [data, setData] = useState(readData);
  const [picked, setPicked] = useState(DEFAULT_SESSION_ID);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  useEffect(() => {
    const refresh = () => setData(readData());
    const events = [CFOP_CLOUD_APPLIED_EVENT, CFOP_CLOUD_SYNC_EVENT, SOLVE_HISTORY_RESTORED_EVENT, SOLVE_HISTORY_TRIMMED_EVENT, "storage", "focus"];
    events.forEach(event => window.addEventListener(event, refresh));
    return () => events.forEach(event => window.removeEventListener(event, refresh));
  }, []);
  const sessions = useMemo(() => ao5EstimateSessions(data.sessions), [data.sessions]);
  const sessionId = sessions.some(session => session.id === picked) ? picked : DEFAULT_SESSION_ID;
  const estimate = useMemo(() =>
    nextAo5Estimate(data.entries, data.sessions, sessionId, data.now),
    [data, sessionId]
  );

  return (
    <div className={pageContainerClass("narrow", "min-w-0 flex flex-col gap-4")}>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 ref={heading} tabIndex={-1} className="m-0 text-2xl font-display font-bold tracking-tight text-ink sm:text-3xl">{t("history.ao5Estimate.title")}</h1>
        <Link href="/history" className={`${buttonClass("soft")} min-h-11`}>{t("history.ao5Estimate.back")}</Link>
      </header>
      <section aria-label={t("history.ao5Estimate.title")} className="min-w-0 rounded-card bg-surface p-4 sm:p-6">
        <p className="m-0 text-sm text-muted">{t("history.ao5Estimate.intro", { days: NEXT_AO5_WINDOW_DAYS, max: NEXT_AO5_MAX_SAMPLE })}</p>
        <label htmlFor="ao5-estimate-session" className="mt-4 mb-2 block text-sm font-semibold text-ink">{t("history.ao5Estimate.session")}</label>
        <Select id="ao5-estimate-session" className="w-full sm:max-w-sm" buttonClassName="min-h-11 min-w-0 [&>span:first-child]:min-w-0 [&>span:first-child]:truncate" value={sessionId} onChange={event => { setPicked(event.target.value); setData(readData()); }}>
          <option value={DEFAULT_SESSION_ID}>{t("timer.session.default")}</option>
          {sessions.map(session => <option key={session.id} value={session.id}>{session.name}</option>)}
        </Select>
        <div className="mt-4 flex flex-col gap-2">
          <h2 className="m-0 text-sm font-semibold text-ink">{t("history.ao5Estimate.fixed")}</h2>
          <p className="m-0 flex flex-wrap gap-3 text-sm font-mono tabular-nums text-ink">
            {estimate.recent.length ? [...estimate.recent].reverse().map((ms, index) => (
              <span key={index}>{ms === null ? "DNF" : formatSolveTime(ms)}</span>
            )) : "—"}
          </p>
          <p className="m-0 text-sm text-muted">{t("history.ao5Estimate.sample", { count: estimate.sampleCount })}</p>
        </div>
        <div aria-live="polite" className="mt-4">
          {estimate.targets ? (
            <dl className="m-0 grid grid-cols-1 gap-2 sm:grid-cols-3">
              {estimate.targets.map(({ thresholdMs, hits }) => (
                <div key={thresholdMs} className="min-w-0 rounded-panel bg-surface-2 p-3">
                  <dt className="m-0 text-sm font-semibold text-ink">Sub-{thresholdMs / 1000}</dt>
                  <dd className="m-0 mt-1 font-display text-2xl font-bold tabular-nums text-ink">{Math.round(hits / estimate.sampleCount * 100)}%</dd>
                  <dd className="m-0 text-xs text-muted">{t("history.ao5Estimate.hits", { hits, count: estimate.sampleCount })}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="m-0 rounded-panel bg-surface-2 p-3 text-sm text-ink">
              {estimate.recent.length < 4
                ? t("history.ao5Estimate.needFour", { missing: 4 - estimate.recent.length })
                : t("history.ao5Estimate.needSample", { min: NEXT_AO5_MIN_SAMPLE, missing: NEXT_AO5_MIN_SAMPLE - estimate.sampleCount })}
            </p>
          )}
        </div>
        <p className="m-0 mt-4 text-xs leading-relaxed text-muted">{t("history.ao5Estimate.penalties")}</p>
        <p className="m-0 mt-2 text-xs leading-relaxed text-muted">{t("history.ao5Estimate.limit")}</p>
        <p className="m-0 mt-2 text-xs leading-relaxed text-muted">{t("history.ao5Estimate.privacy")}</p>
      </section>
      <WeeklyGoalForecastCard entries={data.entries} sessions={data.sessions} sessionId={sessionId} now={data.now} />
    </div>
  );
}
