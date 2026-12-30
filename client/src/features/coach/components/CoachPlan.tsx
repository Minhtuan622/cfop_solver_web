import { useEffect, useState } from "react";
import { Link } from "wouter";
import { buttonClass } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useLanguage } from "@/contexts/LanguageContext";
import { formatNumber, localeOf } from "@/lib/locale";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import type { SolveSession } from "@/lib/solveSessions";
import { CoachTimerButton } from "./CoachTimerButton";
import { CoachWeeklyPlan } from "./CoachWeeklyPlan";
import type { CoachGoalTarget } from "../lib/coachGoals";
import type { CoachCaseInsights } from "../lib/coachCaseInsights";
import { CoachCrossPractice } from "./CoachCrossPractice";
import { crossPracticeKey } from "../lib/coachCrossPractice";
import { CoachDrillCycleCard } from "./CoachDrillCycle";
import { coachDrillStorageKey } from "../lib/coachDrillPreference";
import { COACH_MIN_VALID_SOLVES, COACH_PHASE_REFERENCE, type CoachAnalysis } from "../lib/coachAnalysis";
import { readCoachDrill } from "../lib/coachDrillPreference";
import { readCrossCycle } from "../lib/coachCrossCycle";
import { readCrossPractice } from "../lib/coachCrossPractice";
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
  const why = !analysis ? "" : recommendation === "collect" ? t("coach.why.collect", { count: count(analysis.validCount), missing: count(Math.max(0, COACH_MIN_VALID_SOLVES - analysis.validCount)), min: count(COACH_MIN_VALID_SOLVES) })
    : recommendation === "measure" ? t("coach.why.measure", { count: count(analysis.phaseSampleCount) })
    : recommendation === "penalty" ? t("coach.why.penalty", { count: count(analysis.dnfCount + analysis.plusTwoCount), total: count(analysis.solveCount), rate: percent((analysis.dnfCount + analysis.plusTwoCount) / analysis.solveCount) })
    : focus ? t("coach.why.phase", { phase: focus.phase, share: percent(focus.share), baseline: percent(COACH_PHASE_REFERENCE[focus.phase]) })
    : t("coach.why.consistency");
  const resource = resources[recommendation];
  const storageKey = coachDrillStorageKey();
  const crossKey = crossPracticeKey();
  const [drillsOpen, setDrillsOpen] = useState(
    () => (analysis !== null && analysis.recommendation !== "collect")
      || Boolean(readCoachDrill(storageKey) || readCrossCycle(crossKey) || readCrossPractice(crossKey).length),
  );
  // Dữ liệu trực tiếp về sau lần vẽ đầu: đủ lượt thì mở bài chuyên sâu như trước.
  useEffect(() => {
    if (analysis && analysis.recommendation !== "collect") setDrillsOpen(true);
  }, [analysis]);
  return (
    <Card padded className="flex min-w-0 flex-col gap-4 bg-surface">
      {analysis ? <>
      <div>
        <h2 className="mb-2 text-sm font-semibold text-muted">{t("coach.plan")}</h2>
        <h3 className="font-display text-2xl font-bold text-ink">{t(`coach.focus.${recommendation}`)}</h3>
        <p className="mt-2 text-sm leading-relaxed text-muted">{why}</p>
      </div>
      {/* Việc chính đứng ngay sau lý do, trước kế hoạch tuần và các bài chuyên sâu. */}
      <div className="flex flex-wrap gap-2">
        {resource.href === "/timer" ? <CoachTimerButton owner={owner} measure={recommendation === "measure"} variant="primary">{t(resource.label)}</CoachTimerButton> : <Link href={resource.href} className={buttonClass("primary")}>{t(resource.label)}</Link>}
        {resource.href !== "/timer" ? <CoachTimerButton owner={owner}>{t("coach.openTimer")}</CoachTimerButton> : null}
        {(recommendation === "consistency" || recommendation === "penalty") ? <Link href="/history" className={buttonClass("soft")}>{t("coach.openHistory")}</Link> : null}
      </div>
      <CoachWeeklyPlan analysis={analysis} entries={measuredEntries ?? entries} snapshotEntries={entries} sessions={sessions} now={now} owner={owner} drillKey={storageKey} crossKey={crossKey} caseInsights={caseInsights} goalSelection={goalSelection} onRefreshHistory={onRefreshHistory} />
      <ol className="list-decimal space-y-3 pl-5 text-sm leading-relaxed text-ink">
        <li>{t(`coach.drill.${recommendation}.1`)}</li>
        <li>{t(`coach.drill.${recommendation}.2`)}</li>
      </ol>
      </> : <CoachTimerButton owner={owner} className="self-start">{t("coach.openTimer")}</CoachTimerButton>}
      {/* Người chưa đủ dữ liệu và chưa luyện gì thì bài chuyên sâu được gấp lại cho gọn. */}
      <details className="group min-w-0" data-testid="coach-drills" open={drillsOpen} onToggle={event => setDrillsOpen(event.currentTarget.open)}>
        <summary className="flex min-h-11 cursor-pointer items-center rounded-panel bg-surface-2 px-3 text-sm font-semibold text-ink focus-visible:ring-4 focus-visible:ring-primary/20">
          {t("coach.drills.optional")}
        </summary>
        <div className="mt-3 flex min-w-0 flex-col gap-4">
          <CoachDrillCycleCard key={storageKey} recommendation={recommendation} entries={entries} sessions={sessions} now={now} storageKey={storageKey} onRefreshHistory={onRefreshHistory} />
          <CoachCrossPractice key={crossKey} storageKey={crossKey} historyEntries={entries} sessions={sessions} />
        </div>
      </details>
    </Card>
  );
}
