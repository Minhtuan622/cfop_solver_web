import { useEffect, useMemo, useState } from "react";
import { CoachTimerButton } from "./CoachTimerButton";
import { coachTimerOwner } from "@/lib/coachTimerLink";
import { CoachExactCaseButton } from "./CoachExactCaseButton";
import { CoachF2LInsightsView } from "./CoachF2LInsights";
import { Link } from "wouter";
import { Button, buttonClass } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useLanguage } from "@/contexts/LanguageContext";
import { formatNumber, localeOf } from "@/lib/locale";
import { formatSolveTime, type SolveHistoryEntry } from "@/lib/solveHistory";
import type { SolveSession } from "@/lib/solveSessions";
import {
  analyzeCoachCaseCandidates,
  coachCaseCandidates,
  COACH_CASE_MIN_EXCESS_MS,
  COACH_CASE_MIN_PEER_CASES,
  COACH_CASE_MIN_PEER_SAMPLES,
  COACH_CASE_MIN_RATIO,
  COACH_CASE_MIN_SAMPLES,
  COACH_CASE_WINDOW,
  type CoachCaseInsights,
} from "../lib/coachCaseInsights";

type AnalysisState =
  | { snapshot: readonly SolveHistoryEntry[]; status: "ready"; result: CoachCaseInsights }
  | { snapshot: readonly SolveHistoryEntry[]; status: "error" };

const actionClass = "!min-h-[48px] !transform-none !transition-none";

export function CoachCaseCard({ entries, sessions, now, onInsights }: {
  entries: readonly SolveHistoryEntry[];
  sessions: readonly SolveSession[];
  now: number;
  onInsights?: (result: CoachCaseInsights | null) => void;
}) {
  const { t, language } = useLanguage();
  const candidates = useMemo(() => coachCaseCandidates(entries, sessions, now), [entries, sessions, now]);
  const [state, setState] = useState<AnalysisState | null>(null);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (!candidates.length) return;
    let cancelled = false;
    void import("@/features/cfop/lib/cfopCatalog").then(({ CFOP_CATALOG }) =>
      analyzeCoachCaseCandidates(candidates, {
        oll: CFOP_CATALOG.filter(item => item.family === "oll"),
        pll: CFOP_CATALOG.filter(item => item.family === "pll"),
        f2l: CFOP_CATALOG.filter(item => item.family === "f2l"),
      }, () => cancelled)
    ).then(result => {
      if (!cancelled && result) setState({ snapshot: candidates, status: "ready", result });
    }).catch(() => {
      if (!cancelled) setState({ snapshot: candidates, status: "error" });
    });
    return () => { cancelled = true; };
  }, [candidates, retry]);

  // The old owner's/old history's result must not flash while a new snapshot
  // is waiting for its own asynchronous analysis.
  const current = state?.snapshot === candidates ? state : null;
  useEffect(() => {
    onInsights?.(current?.status === "ready" ? current.result : null);
  }, [current, onInsights]);
  const locale = localeOf(language);
  const count = (value: number) => formatNumber(value, locale);
  const retryAnalysis = () => { setState(null); setRetry(value => value + 1); };

  return (
    <Card padded className="flex min-w-0 flex-col gap-3" aria-label={t("coach.case.title")}>
      <h2 className="text-lg font-semibold text-ink">{t("coach.case.title")}</h2>
      <p className="m-0 text-sm leading-relaxed text-muted">{t("coach.case.intro")}</p>
      {candidates.length === 0 ? (
        <>
          <p className="m-0 text-sm text-muted" role="status">{t("coach.case.noTrace")}</p>
          <CoachTimerButton owner={coachTimerOwner()} className={`${actionClass} self-start`}>{t("coach.case.openTimer")}</CoachTimerButton>
        </>
      ) : !current ? (
        <p className="m-0 text-sm text-muted" role="status">{t("coach.case.loading", { count: count(candidates.length) })}</p>
      ) : current.status === "error" ? (
        <>
          <p className="m-0 text-sm text-muted" role="status">{t("coach.case.error")}</p>
          <Button variant="soft" className={`self-start ${actionClass}`} onClick={retryAnalysis}>{t("coach.case.retry")}</Button>
        </>
      ) : (
        <>
          <p className="m-0 text-sm text-muted" role="status">{t("coach.case.coverage", {
            verified: count(current.result.verifiedTraces), total: count(current.result.candidates),
            oll: count(current.result.ollSamples), pll: count(current.result.pllSamples),
          })}</p>
          {current.result.priorities.length ? (
            <>
              <ul className="m-0 flex min-w-0 list-none flex-col gap-2 p-0">
                {current.result.priorities.map(item => (
                  <li key={`${item.family}:${item.id}`} className="flex min-w-0 flex-col gap-2 rounded-panel bg-surface-2 p-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <strong className="text-base font-semibold text-ink">{item.id}</strong>
                      <p className="m-0 text-sm text-ink">{t("coach.case.median", { time: formatSolveTime(item.medianMs), count: count(item.samples) })}</p>
                      <p className="m-0 text-sm text-muted">{t("coach.case.peerMedian", { time: formatSolveTime(item.peerMedianMs), count: count(item.peerSamples), cases: count(item.peerCases) })}</p>
                    </div>
                    <Link href={`/learn/review?lane=cfop&case=${encodeURIComponent(item.id)}`}
                      className={`${buttonClass("soft")} ${actionClass} shrink-0 self-start`}>
                      {t("coach.case.review", { id: item.id })}
                    </Link>
                    <CoachExactCaseButton phase={item.family} id={item.id} entries={entries} sessions={sessions} now={now} />
                  </li>
                ))}
              </ul>
              <p className="m-0 text-sm leading-relaxed text-muted">{t("coach.case.drill")}</p>
            </>
          ) : (
            <p className="m-0 text-sm text-muted" role="status">{t(current.result.comparableCases ? "coach.case.noOutlier" : "coach.case.low")}</p>
          )}
          <p className="m-0 text-xs leading-relaxed text-muted">{t("coach.case.rule", {
            same: count(COACH_CASE_MIN_SAMPLES), peers: count(COACH_CASE_MIN_PEER_SAMPLES), cases: count(COACH_CASE_MIN_PEER_CASES),
            ratio: formatNumber(COACH_CASE_MIN_RATIO, locale, { maximumFractionDigits: 1 }), excess: formatSolveTime(COACH_CASE_MIN_EXCESS_MS),
          })}</p>
        </>
      )}
      <p className="m-0 text-xs leading-relaxed text-muted">{t("coach.case.scope", { count: count(COACH_CASE_WINDOW) })}</p>
      <CoachF2LInsightsView result={current?.status === "ready" ? current.result.f2l : undefined} entries={entries} sessions={sessions} now={now} />
    </Card>
  );
}
