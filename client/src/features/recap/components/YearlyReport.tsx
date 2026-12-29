import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { Button, buttonClass } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { CFOP_CLOUD_APPLIED_EVENT, CFOP_CLOUD_SYNC_EVENT } from "@/lib/cloudSyncSignal";
import { useLanguage } from "@/contexts/LanguageContext";
import { downloadFile } from "@/lib/browserDownload";
import { formatDateTime, formatNumber, localeOf } from "@/lib/locale";
import { readStoredSolveHistory, SOLVE_HISTORY_TRIMMED_EVENT } from "@/lib/solveHistory";
import { SOLVE_HISTORY_RESTORED_EVENT } from "@/lib/solveHistoryEvents";
import { DEFAULT_SESSION_ID, readStoredSessions } from "@/lib/solveSessions";
import { TIMER_EVENTS, timerEventLabel, type TimerEventId } from "@/lib/timerEvents";
import { buildEventYearProgress, buildYearReport, isYearReportTimedEvent, yearReportCsv, yearReportSessions, yearReportYears, YEAR_REPORT_MIN_MEDIAN, type YearReportStats } from "../lib/yearlyReport";

const readData = () => ({ entries: readStoredSolveHistory(), sessions: readStoredSessions(), now: Date.now() });
const timedEvents = TIMER_EVENTS.filter(({ id }) => isYearReportTimedEvent(id));

function YearPeriod({ title, stats }: { title: string; stats: YearReportStats }) {
  const { t, language } = useLanguage();
  const locale = localeOf(language);
  const time = (ms: number | null) => ms === null ? "—" : `${formatNumber(ms / 1000, locale, { maximumFractionDigits: 2 })}s`;
  const rows = [
    ["recap.report.attempts", stats.attempts], ["recap.report.valid", stats.valid],
    ["recap.report.dnf", stats.dnf], ["recap.report.plusTwo", stats.plusTwo],
    ["recap.report.days", stats.activeDays], ["recap.report.best", time(stats.bestMs)], ["recap.report.median", time(stats.medianMs)],
  ] as const;
  return (
    <div className="min-w-0 rounded-panel bg-surface-2 p-3">
      <h3 className="m-0 font-semibold text-ink">{title}</h3>
      <p className="m-0 mt-1 text-xs text-muted">
        {t("recap.report.from", { date: formatDateTime(stats.period.from, locale, { dateStyle: "medium", timeStyle: "short" }) })}<br />
        {t("recap.report.through", { date: formatDateTime(stats.period.to - 1, locale, { dateStyle: "medium", timeStyle: "short" }) })}
      </p>
      <dl className="m-0 mt-3 flex flex-col gap-2">
        {rows.map(([key, value]) => (
          <div key={key} className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
            <dt className="text-xs text-muted">{t(key)}</dt>
            <dd className="m-0 text-sm font-semibold tabular-nums text-ink">{typeof value === "number" ? formatNumber(value, locale) : value}</dd>
          </div>
        ))}
      </dl>
      {stats.valid < YEAR_REPORT_MIN_MEDIAN && <p className="m-0 mt-2 text-xs text-muted">{t("recap.report.needMedian", { count: YEAR_REPORT_MIN_MEDIAN })}</p>}
    </div>
  );
}

export function YearlyReport() {
  const { t, language } = useLanguage();
  const [data, setData] = useState(readData);
  const [pickedYear, setPickedYear] = useState(() => new Date().getFullYear());
  const [eventId, setEventId] = useState<TimerEventId>("333");
  const [pickedSession, setPickedSession] = useState(DEFAULT_SESSION_ID);
  useEffect(() => {
    const refresh = () => setData(readData());
    const events = [CFOP_CLOUD_APPLIED_EVENT, CFOP_CLOUD_SYNC_EVENT, SOLVE_HISTORY_RESTORED_EVENT, SOLVE_HISTORY_TRIMMED_EVENT, "storage", "focus"];
    events.forEach(event => window.addEventListener(event, refresh));
    return () => events.forEach(event => window.removeEventListener(event, refresh));
  }, []);
  const years = useMemo(() => yearReportYears(data.entries, data.now), [data]);
  const year = years.includes(pickedYear) ? pickedYear : (years[0] ?? pickedYear);
  const sessions = useMemo(() => yearReportSessions(data.sessions, eventId), [data.sessions, eventId]);
  const sessionId = sessions.some(session => session.id === pickedSession) ? pickedSession : DEFAULT_SESSION_ID;
  const report = useMemo(() => buildYearReport(data.entries, data.sessions, year, eventId, sessionId, data.now), [data, year, eventId, sessionId]);
  const eventProgress = useMemo(() => buildEventYearProgress(data.entries, year, data.now), [data, year]);
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  const periods = report ? (
    <>
      <YearPeriod title={t("recap.report.selected", { year })} stats={report.current} />
      <YearPeriod title={t("recap.report.comparison", { year: year - 1 })} stats={report.previous} />
    </>
  ) : null;

  return (
    <section aria-label={t("recap.report.title")} className="min-w-0 w-full rounded-card bg-surface p-4 text-left sm:p-5">
      <h2 className="m-0 text-lg font-semibold text-ink">{t("recap.report.title")}</h2>
      <p className="m-0 mt-1 text-xs font-semibold text-primary">{t("recap.report.scope")}</p>
      <p className="m-0 mt-2 text-sm text-muted">{t("recap.report.intro")}</p>
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="min-w-0">
          <label htmlFor="year-report-year" className="mb-1 block text-xs font-semibold text-muted">{t("recap.report.year")}</label>
          <Select id="year-report-year" buttonClassName="min-h-11" value={String(year)} onChange={event => setPickedYear(Number(event.target.value))}>
            {years.map(item => <option key={item} value={String(item)}>{item}</option>)}
          </Select>
        </div>
        <div className="min-w-0">
          <label htmlFor="year-report-event" className="mb-1 block text-xs font-semibold text-muted">{t("recap.report.event")}</label>
          <Select id="year-report-event" buttonClassName="min-h-11" value={eventId} onChange={event => {
            if (isYearReportTimedEvent(event.target.value)) {
              setEventId(event.target.value);
              setPickedSession(DEFAULT_SESSION_ID);
            }
          }}>
            {timedEvents.map(item => <option key={item.id} value={item.id}>{timerEventLabel(item.id, language)}</option>)}
          </Select>
        </div>
        <div className="min-w-0 sm:col-span-2">
          <label htmlFor="year-report-session" className="mb-1 block text-xs font-semibold text-muted">{t("recap.report.session")}</label>
          <Select id="year-report-session" buttonClassName="min-h-11 min-w-0 [&>span:first-child]:min-w-0 [&>span:first-child]:truncate" value={sessionId} onChange={event => setPickedSession(event.target.value)}>
            <option value={DEFAULT_SESSION_ID}>{t("timer.session.default")}</option>
            {sessions.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </Select>
        </div>
      </div>
      {report ? (
        <>
          <p className="m-0 mt-4 text-xs text-muted">
            {t(report.partial ? "recap.report.partial" : "recap.report.full", { timezone })}
          </p>
          {report.current.attempts || report.previous.attempts ? (
            <div aria-live="polite" className="mt-3 grid grid-cols-1 items-start gap-2 sm:grid-cols-2">{periods}</div>
          ) : (
            <div className="mt-3 rounded-panel bg-surface-2 p-3">
              <p className="m-0 text-sm text-ink" role="status">{t("recap.report.none", { year, prior: year - 1 })}</p>
              <Link href="/timer" className={`${buttonClass("soft")} mt-2 min-h-11 bg-surface`}>{t("nav.timer")}</Link>
              <details className="mt-2">
                <summary className="flex min-h-11 cursor-pointer items-center text-xs font-semibold text-muted focus-visible:ring-4 focus-visible:ring-primary/20">{t("recap.report.details")}</summary>
                <div className="mt-2 grid grid-cols-1 items-start gap-2 sm:grid-cols-2">{periods}</div>
              </details>
            </div>
          )}
          <p className="m-0 mt-3 text-xs leading-relaxed text-muted">{t("recap.report.rules")}</p>
          <p className="m-0 mt-2 text-xs leading-relaxed text-muted">{t("recap.report.exportScope")}</p>
          <Button type="button" variant="soft" className="mt-3 min-h-11 w-full sm:w-auto" onClick={() =>
            downloadFile(`cfop-yearly-${year}-${eventId}.csv`, "text/csv;charset=utf-8", "\uFEFF" + yearReportCsv(report, timezone))
          }>{t("recap.report.export")}</Button>
          <section aria-label={t("recap.progress.title")} className="mt-9 min-w-0">
            <h3 className="m-0 text-base font-semibold text-ink">{t("recap.progress.title")}</h3>
            <p className="m-0 mt-2 text-xs leading-relaxed text-muted">{t("recap.progress.scope", { year, prior: year - 1 })}</p>
            <p className="m-0 mt-2 text-xs leading-relaxed text-muted">{t("recap.progress.rules", { count: YEAR_REPORT_MIN_MEDIAN })}</p>
            {eventProgress.length ? (
              <ul aria-live="polite" className="m-0 mt-3 grid list-none grid-cols-1 gap-2 p-0 sm:grid-cols-2">
                {eventProgress.map(row => (
                  <li key={row.eventId} className="min-w-0 rounded-panel bg-surface-2 p-3">
                    <h4 className="m-0 text-sm font-semibold text-ink">{timerEventLabel(row.eventId, language)}</h4>
                    <p className="m-0 mt-1 break-words text-sm font-semibold text-ink">{row.medianChangePercent === null
                      ? t("recap.progress.insufficient")
                      : t("recap.progress.change", { value: formatNumber(row.medianChangePercent === 0 ? 0 : row.medianChangePercent, localeOf(language), { signDisplay: "exceptZero" }) })}</p>
                    <p className="m-0 mt-2 text-xs text-muted">{t("recap.progress.sample", { year, valid: row.current.valid, attempts: row.current.attempts, dnf: row.current.dnf })}</p>
                    <p className="m-0 text-xs text-muted">{t("recap.progress.sample", { year: year - 1, valid: row.previous.valid, attempts: row.previous.attempts, dnf: row.previous.dnf })}</p>
                  </li>
                ))}
              </ul>
            ) : <p className="m-0 mt-3 text-sm text-muted">{t("recap.progress.empty")}</p>}
          </section>
        </>
      ) : null}
    </section>
  );
}
