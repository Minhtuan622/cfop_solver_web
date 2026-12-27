import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { buttonClass } from "@/components/ui/Button";
import { pageContainerClass } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { CFOP_CLOUD_APPLIED_EVENT, CFOP_CLOUD_SYNC_EVENT } from "@/lib/cloudSyncSignal";
import { readSolveHistory, SOLVE_HISTORY_TRIMMED_EVENT } from "@/lib/solveHistory";
import { SOLVE_HISTORY_RESTORED_EVENT } from "@/lib/solveHistoryEvents";
import { timerEventLabel } from "@/lib/timerEvents";
import { PracticeCalendarTile } from "./PracticeCalendarTile";
import { SolveHoursTile } from "./SolveHoursTile";
import { statsScope } from "../lib/statsScope";

/** Read-only entry independent of the user's dashboard layout and filters.
 * Selecting a specific date is an explicit navigation into the ordinary list. */
export function HistoryActivityView() {
  const { language, t } = useLanguage();
  const [, navigate] = useLocation();
  const [entries, setEntries] = useState(readSolveHistory);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus(); }, []);
  useEffect(() => {
    const refresh = () => setEntries(readSolveHistory());
    const events = [CFOP_CLOUD_APPLIED_EVENT, CFOP_CLOUD_SYNC_EVENT, SOLVE_HISTORY_RESTORED_EVENT, SOLVE_HISTORY_TRIMMED_EVENT, "storage", "focus"];
    events.forEach(event => window.addEventListener(event, refresh));
    return () => events.forEach(event => window.removeEventListener(event, refresh));
  }, []);
  const dates = useMemo(() => entries.map(entry => entry.createdAt), [entries]);
  const scope = useMemo(() => statsScope(entries), [entries]);
  return (
    <div className={pageContainerClass("narrow", "min-w-0 flex flex-col gap-4")}>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 ref={heading} tabIndex={-1} className="m-0 min-w-0 text-2xl font-display font-bold tracking-tight text-ink sm:text-3xl">{t("history.activity.title")}</h1>
        <Link href="/history" className={buttonClass("soft") + " min-h-11"}>{t("history.ao5Estimate.back")}</Link>
      </header>
      <p className="m-0 text-sm text-muted">{t("history.activity.detail")}</p>
      <PracticeCalendarTile createdAt={dates} onShowDay={day => navigate("/history?day=" + encodeURIComponent(day))} />
      {scope ? <p className="m-0 text-xs text-muted">{t("history.statsScope", { event: timerEventLabel(scope.event, language) })}</p> : null}
      <SolveHoursTile entries={scope?.entries ?? entries} />
    </div>
  );
}
