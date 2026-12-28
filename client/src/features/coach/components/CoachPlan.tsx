import { Link } from "wouter";
import { buttonClass } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useLanguage } from "@/contexts/LanguageContext";
import { formatNumber, localeOf } from "@/lib/locale";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import type { SolveSession } from "@/lib/solveSessions";
import { CoachWeeklyPlan } from "./CoachWeeklyPlan";
import type { CoachGoalTarget } from "../lib/coachGoals";
import type { CoachCaseInsights } from "../lib/coachCaseInsights";
import { CoachCrossPractice } from "./CoachCrossPractice";
import { crossPracticeKey } from "../lib/coachCrossPractice";
import { CoachDrillCycleCard } from "./CoachDrillCycle";
import { coachDrillStorageKey } from "../lib/coachDrillPreference";
import { COACH_PHASE_REFERENCE, type CoachAnalysis } from "../lib/coachAnalysis";
const resources = {
  collect: { href: "/timer", label: "coach.openTimer" },
  measure: { href: "/timer", label: "coach.openTimer" },
  cross: { href: "/learn/solve", label: "coach.openSolver" },
  f2l: { href: "/learn/catalog", label: "coach.openCatalog" },
  oll: { href: "/learn/review?lane=cfop", label: "coach.openReview" },
  pll: { href: "/learn/review?lane=cfop", label: "coach.openReview" },
  penalty: { href: "/timer", label: "coach.openTimer" },
  consistency: { href: "/timer", label: "coach.openTimer" },
} as const;

export function CoachPlan({ analysis, entries, measuredEntries, sessions, now, owner, caseInsights, goalSelection, onRefreshHistory }: { analysis: CoachAnalysis | null; entries: readonly SolveHistoryEntry[]; measuredEntries?: readonly SolveHistoryEntry[]; sessions: readonly SolveSession[]; now: number; owner: string; caseInsights: CoachCaseInsights | null; goalSelection: { target: CoachGoalTarget | null; persisted: boolean }; onRefreshHistory?: () => void }) {
  const { t, language } = useLanguage();
  const recommendation = analysis?.recommendation ?? "collect";
  const { focusPhase, phases } = analysis ?? { focusPhase:null, phases:[] };
  const focus = focusPhase ? phases.find(phase => phase.phase === focusPhase) : undefined;
  const locale = localeOf(language);
  const percent = (value: number) => formatNumber(value, locale, { style: "percent", maximumFractionDigits: 1 });
  const count = (value: number) => formatNumber(value, locale);
  const why = !analysis ? "" : recommendation === "collect" ? t("coach.why.collect", { count: count(analysis.validCount) })
    : recommendation === "measure" ? t("coach.why.measure", { count: count(analysis.phaseSampleCount) })
    : recommendation === "penalty" ? t("coach.why.penalty", { count: count(analysis.dnfCount + analysis.plusTwoCount), total: count(analysis.solveCount), rate: percent((analysis.dnfCount + analysis.plusTwoCount) / analysis.solveCount) })
    : focus ? t("coach.why.phase", { phase: focus.phase, share: percent(focus.share), baseline: percent(COACH_PHASE_REFERENCE[focus.phase]) })
    : t("coach.why.consistency");
  const resource = resources[recommendation];
  const storageKey = coachDrillStorageKey();
  const crossKey = crossPracticeKey();
  return (
    <Card padded className="flex min-w-0 flex-col gap-4 bg-surface">
      {analysis ? <>
      <div>
        <h2 className="mb-2 text-sm font-semibold text-muted">{t("coach.plan")}</h2>
        <h3 className="font-display text-2xl font-bold text-ink">{t(`coach.focus.${recommendation}`)}</h3>
        <p className="mt-2 text-sm leading-relaxed text-muted">{why}</p>
      </div>
      <CoachWeeklyPlan analysis={analysis} entries={measuredEntries ?? entries} sessions={sessions} owner={owner} drillKey={storageKey} crossKey={crossKey} caseInsights={caseInsights} goalSelection={goalSelection} />
      <ol className="list-decimal space-y-3 pl-5 text-sm leading-relaxed text-ink">
        <li>{t(`coach.drill.${recommendation}.1`)}</li>
        <li>{t(`coach.drill.${recommendation}.2`)}</li>
      </ol>
      </> : null}
      <CoachDrillCycleCard key={storageKey} recommendation={recommendation} entries={entries} sessions={sessions} now={now} storageKey={storageKey} onRefreshHistory={onRefreshHistory} />
      <CoachCrossPractice key={crossKey} storageKey={crossKey} historyEntries={entries} sessions={sessions} />
      {analysis ? <div className="flex flex-wrap gap-2">
        <Link href={resource.href} className={buttonClass("primary")}>{t(resource.label)}</Link>
        {resource.href !== "/timer" ? <Link href="/timer" className={buttonClass("soft")}>{t("coach.openTimer")}</Link> : null}
        {(recommendation === "consistency" || recommendation === "penalty") ? <Link href="/history" className={buttonClass("soft")}>{t("coach.openHistory")}</Link> : null}
      </div> : <Link href="/timer" className={buttonClass("soft")}>{t("coach.openTimer")}</Link>}
    </Card>
  );
}
