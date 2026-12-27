import { CoachExactCaseButton } from "./CoachExactCaseButton";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import type { SolveSession } from "@/lib/solveSessions";
import { Link } from "wouter";
import { buttonClass } from "@/components/ui/Button";
import { useLanguage } from "@/contexts/LanguageContext";
import { formatNumber, localeOf } from "@/lib/locale";
import { formatSolveTime } from "@/lib/solveHistory";
import { F2L_MIN_PAIR_TRACES, F2L_MIN_CASE_SAMPLES, F2L_MIN_PEER_SAMPLES, F2L_MIN_PEER_CASES, F2L_CASE_RATIO, F2L_CASE_EXCESS_MS, type CoachF2LInsights } from "../lib/coachF2LInsights";

export function CoachF2LInsightsView({ result, entries, sessions, now }: { result?: CoachF2LInsights; entries: readonly SolveHistoryEntry[]; sessions: readonly SolveSession[]; now: number }) {
  const { t, language } = useLanguage();
  const locale = localeOf(language);
  const count = (n: number) => formatNumber(n, locale);
  return (
    <section aria-label={t("coach.f2lInsight.title")} className="flex min-w-0 flex-col gap-3 rounded-panel bg-surface-2 p-3 sm:p-4">
      <h3 className="m-0 text-base font-semibold text-ink">{t("coach.f2lInsight.title")}</h3>
      <p className="m-0 text-sm text-muted">{t("coach.f2lInsight.intro")}</p>
      {!result ? <p className="m-0 text-sm text-muted">{t("coach.f2lInsight.wait")}</p> : (
        <>
          <p className="m-0 text-sm text-muted" role="status">{t("coach.f2lInsight.coverage",{
            ordered:count(result.orderedTraces), total:count(result.verifiedTraces), cases:count(result.identifiedTraces), unknown:count(result.orderedTraces-result.identifiedTraces),
          })}</p>
          {result.mediansMs ? (
            <ul className="m-0 grid grid-cols-2 list-none gap-2 p-0 sm:grid-cols-4">
              {result.mediansMs.map((ms,index)=>(
                <li key={index} className="min-w-0 rounded-panel bg-surface p-2">
                  <p className="m-0 text-xs text-muted">{t("coach.f2lInsight.pair",{index:count(index+1)})}</p>
                  <strong className="text-sm font-semibold tabular-nums text-ink">{formatSolveTime(ms)}</strong>
                </li>
              ))}
            </ul>
          ) : <p className="m-0 text-sm text-muted">{t("coach.f2lInsight.lowPairs",{count:count(F2L_MIN_PAIR_TRACES)})}</p>}
          {result.priorities.length > 0 ? (
            <>
              <ul className="m-0 flex list-none flex-col gap-2 p-0">
                {result.priorities.map(item=>(
                  <li key={item.id} className="flex min-w-0 flex-col gap-2 rounded-panel bg-surface p-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <strong className="text-sm font-semibold text-ink">{item.id} · {item.slot}</strong>
                      <p className="m-0 text-sm text-ink">{t("coach.case.median",{time:formatSolveTime(item.medianMs),count:count(item.samples)})}</p>
                      <p className="m-0 text-sm text-muted">{t("coach.f2lInsight.peers",{time:formatSolveTime(item.peerMedianMs),count:count(item.peerSamples),cases:count(item.peerCases)})}</p>
                    </div>
                    <Link href={`/learn/review?lane=cfop&case=${encodeURIComponent(item.id)}`} className={`${buttonClass("soft")} !min-h-[48px] !transition-none self-start shrink-0`}>
                      {t("coach.case.review",{id:item.id})}
                    </Link>
                    <CoachExactCaseButton phase="f2l" id={item.id} entries={entries} sessions={sessions} now={now} />
                  </li>
                ))}
              </ul>
              <p className="m-0 text-sm text-muted">{t("coach.f2lInsight.drill")}</p>
            </>
          ) : <p className="m-0 text-sm text-muted">{t(result.comparableCases ? "coach.f2lInsight.noOutlier" : "coach.f2lInsight.lowCases")}</p>}
          <p className="m-0 text-xs leading-relaxed text-muted">{t("coach.f2lInsight.rule",{
            same:count(F2L_MIN_CASE_SAMPLES),peers:count(F2L_MIN_PEER_SAMPLES),cases:count(F2L_MIN_PEER_CASES),
            ratio:formatNumber(F2L_CASE_RATIO,locale,{maximumFractionDigits:1}),excess:formatSolveTime(F2L_CASE_EXCESS_MS),
          })}</p>
        </>
      )}
      <p className="m-0 text-xs text-muted">{t("coach.f2lInsight.scope")}</p>
    </section>
  );
}
