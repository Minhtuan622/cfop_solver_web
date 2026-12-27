import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormControls";
import { Select } from "@/components/ui/Select";
import { useLanguage } from "@/contexts/LanguageContext";
import { CFOP_CLOUD_APPLIED_EVENT, CFOP_CLOUD_SYNC_EVENT } from "@/lib/cloudSyncSignal";
import { formatNumber, localeOf } from "@/lib/locale";
import { readStoredSolveHistory, SOLVE_HISTORY_TRIMMED_EVENT } from "@/lib/solveHistory";
import { SOLVE_HISTORY_RESTORED_EVENT } from "@/lib/solveHistoryEvents";
import { readStoredSessions } from "@/lib/solveSessions";
import type { TimerEventId } from "@/lib/timerEvents";
import { loadPracticeCases, type PracticeCase } from "../lib/practiceScrambles";
import { collectPracticeObservations, observedPracticeCases, practiceCaseTrend, PRACTICE_TREND_DAYS, PRACTICE_TREND_MIN_VALID, TREND_SOURCES, type PracticeTrendPeriod, type TrendEvent, type TrendSource } from "../lib/practiceCaseTrend";

const MAX_CASE_OPTIONS = 60;
const readData = () => ({ entries: readStoredSolveHistory(), sessions: readStoredSessions(), now: Date.now() });
type CatalogStatus = { caseId: string; candidate: PracticeCase | null; failed: boolean };

function TrendPeriod({ title, summary }: { title: string; summary: PracticeTrendPeriod }) {
  const { t, language } = useLanguage();
  const locale = localeOf(language);
  return (
    <div className="min-w-0 rounded-panel bg-surface-2 p-3">
      <h4 className="m-0 text-sm font-semibold text-ink">{title}</h4>
      <p className="m-0 mt-2 text-xs text-muted">{t("timer.practiceTrend.sample", { valid: summary.valid, attempts: summary.attempts })}</p>
      <p className="m-0 mt-1 text-xs text-muted">{t("timer.practiceTrend.penalties", { dnf: summary.dnf, plusTwo: summary.plusTwo })}</p>
      <p className="m-0 mt-2 text-xs text-muted">{t("timer.practiceTrend.median")}</p>
      <p className="m-0 mt-1 break-words text-base font-semibold tabular-nums text-ink">
        {summary.medianMs === null ? "—" : `${formatNumber(summary.medianMs / 1000, locale, { maximumFractionDigits: 2 })}s`}
      </p>
    </div>
  );
}

/** Across known practice sessions, not the current full-solve analytics filter.
 * Reads the existing saved timer history only; no new log or study-grade backfill.
 */
export function PracticeCaseTrendCard({ eventId }: { eventId: TimerEventId }) {
  const { t, language } = useLanguage();
  const [data, setData] = useState(readData);
  const [event, setEvent] = useState<TrendEvent>(eventId === "333oh" ? "333oh" : "333");
  const [source, setSource] = useState<TrendSource>("manual");
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState("");
  const [catalog, setCatalog] = useState<CatalogStatus | null>(null);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const refresh = () => setData(readData());
    const events = [CFOP_CLOUD_APPLIED_EVENT, CFOP_CLOUD_SYNC_EVENT, SOLVE_HISTORY_RESTORED_EVENT, SOLVE_HISTORY_TRIMMED_EVENT, "storage", "focus"];
    events.forEach(name => window.addEventListener(name, refresh));
    return () => events.forEach(name => window.removeEventListener(name, refresh));
  }, []);

  const observations = useMemo(() => collectPracticeObservations(data.entries, data.sessions, data.now), [data]);
  const choices = useMemo(() => observedPracticeCases(observations, event, source), [observations, event, source]);
  const matched = choices.filter(item => item.caseId.toLowerCase().includes(query.trim().toLowerCase()));
  const shown = matched.slice(0, MAX_CASE_OPTIONS);
  const selected = shown.find(item => item.caseId === picked) ?? shown[0];
  const caseId = selected?.caseId;
  const kind = selected?.kind;

  useEffect(() => {
    if (!caseId || !kind) return;
    let cancelled = false;
    setCatalog(null);
    // Only load the selected recorded case's family, never all catalogs.
    void loadPracticeCases(kind).then(rows => {
      if (!cancelled) setCatalog({ caseId, candidate: rows.find(row => row.id === caseId) ?? null, failed: false });
    }).catch(() => {
      if (!cancelled) setCatalog({ caseId, candidate: null, failed: true });
    });
    return () => { cancelled = true; };
  }, [caseId, kind, retry]);

  const selectedCatalog = catalog?.caseId === caseId ? catalog : null;
  const trend = useMemo(() => caseId && kind && selectedCatalog?.candidate
    ? practiceCaseTrend(observations, { caseId, kind, eventId: event, source }, selectedCatalog.candidate, data.now)
    : null, [observations, caseId, kind, event, source, selectedCatalog, data.now]);

  return (
    <section aria-label={t("timer.practiceTrend.title")} className="min-w-0 rounded-card bg-surface p-5 sm:p-6">
      <h3 className="m-0 text-sm font-semibold tracking-tight">{t("timer.practiceTrend.title")}</h3>
      <p className="m-0 mt-1 text-sm text-muted">{t("timer.practiceTrend.intro", { days: PRACTICE_TREND_DAYS * 2 })}</p>
      <div className="mt-3 flex flex-col gap-3">
        <div>
          <label htmlFor="practice-trend-event" className="mb-1 block text-xs font-semibold text-muted">{t("timer.practiceTrend.event")}</label>
          <Select id="practice-trend-event" value={event} buttonClassName="min-h-11" onChange={value => {
            const next = value.target.value;
            if (next === "333" || next === "333oh") { setEvent(next); setQuery(""); setPicked(""); }
          }}>
            <option value="333">3×3×3</option>
            <option value="333oh">3×3 OH</option>
          </Select>
        </div>
        <div>
          <label htmlFor="practice-trend-source" className="mb-1 block text-xs font-semibold text-muted">{t("timer.practiceTrend.source")}</label>
          <Select id="practice-trend-source" value={source} buttonClassName="min-h-11" onChange={value => {
            const next = value.target.value;
            if (TREND_SOURCES.some(item => item === next)) { setSource(next as TrendSource); setQuery(""); setPicked(""); }
          }}>
            {TREND_SOURCES.map(item => <option key={item} value={item}>{t(`timer.practiceTrend.source.${item}`)}</option>)}
          </Select>
        </div>
        {choices.length ? (
          <>
            {choices.length > MAX_CASE_OPTIONS ? (
              <Input value={query} onChange={e => setQuery(e.target.value)} className="min-h-11" aria-label={t("timer.practiceTrend.search")} placeholder={t("timer.practiceTrend.search")} />
            ) : null}
            {matched.length > MAX_CASE_OPTIONS ? <p className="m-0 text-xs text-muted">{t("timer.practiceTrend.limit", { count: MAX_CASE_OPTIONS, total: matched.length })}</p> : null}
            {selected ? (
              <div>
                <label htmlFor="practice-trend-case" className="mb-1 block text-xs font-semibold text-muted">{t("timer.practiceTrend.case")}</label>
                <Select id="practice-trend-case" buttonClassName="min-h-11" value={selected.caseId} onChange={value => setPicked(value.target.value)}>
                  {shown.map(item => <option key={item.caseId} value={item.caseId}>{item.caseId}</option>)}
                </Select>
              </div>
            ) : <p className="m-0 text-sm text-muted">{t("timer.practiceTrend.noMatch")}</p>}
          </>
        ) : <p className="m-0 text-sm text-muted">{t("timer.practiceTrend.empty")}</p>}
      </div>
      {selected && !selectedCatalog ? <p role="status" className="m-0 mt-3 text-sm text-muted">{t("timer.practiceTrend.loading")}</p> : null}
      {selectedCatalog?.failed ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <p className="m-0 text-sm text-muted">{t("timer.practiceTrend.failed")}</p>
          <Button variant="soft" type="button" size="sm" className="min-h-11" onClick={() => setRetry(value => value + 1)}>{t("common.retry")}</Button>
        </div>
      ) : selectedCatalog && !trend ? <p className="m-0 mt-3 text-sm text-muted">{t("timer.practiceTrend.notCatalog")}</p> : null}
      {trend && selectedCatalog?.candidate ? (
        <div aria-live="polite" className="mt-3 flex flex-col gap-2">
          <p className="m-0 text-xs text-muted">{t("timer.practiceTrend.catalogAlg")}</p>
          <p className="m-0 break-words font-mono text-xs text-ink">{selectedCatalog.candidate.algorithm}</p>
          <TrendPeriod title={t("timer.practiceTrend.current", { days: PRACTICE_TREND_DAYS })} summary={trend.current} />
          <TrendPeriod title={t("timer.practiceTrend.previous", { days: PRACTICE_TREND_DAYS })} summary={trend.previous} />
          {trend.rejectedScrambles > 0 ? <p className="m-0 text-xs text-muted">{t("timer.practiceTrend.excluded", { count: trend.rejectedScrambles })}</p> : null}
          {trend.deltaMs === null ? (
            <p className="m-0 text-sm text-muted">{t("timer.practiceTrend.notEnough", { count: PRACTICE_TREND_MIN_VALID })}</p>
          ) : (
            <p className="m-0 text-sm font-semibold text-ink">
              {t("timer.practiceTrend.delta", { time: `${trend.deltaMs > 0 ? "+" : ""}${formatNumber(trend.deltaMs / 1000, localeOf(language), { maximumFractionDigits: 2 })}s` })}
            </p>
          )}
        </div>
      ) : null}
      <p className="m-0 mt-3 text-xs leading-relaxed text-muted">{t("timer.practiceTrend.rule")}</p>
    </section>
  );
}
