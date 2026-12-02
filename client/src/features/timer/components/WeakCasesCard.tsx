import { useEffect, useMemo, useState } from "react";
import { Link } from "wouter";
import { Button, buttonClass } from "@/components/ui/Button";
import { useLanguage } from "@/contexts/LanguageContext";
import { formatSolveTime, type SolveHistoryEntry } from "@/lib/solveHistory";
import { normalizeTimerEventId } from "@/lib/timerEvents";
import { queueWeakCasesForReview, weakCaseQueued } from "@/features/cfop/lib/weakCaseQueue";
import { collectCaseSamples, detectWeakCases, WEAK_CASE_WINDOW, type WeakCase } from "../lib/weakCases";

type State = { status: "loading" } | { status: "ready"; weak: WeakCase[]; analysed: number };

const seconds = (ms: number) => `${(ms / 1000).toFixed(2)}s`;

/** Quét lượt giải có ghi thời gian từng nước, tìm OLL/PLL chậm bất thường và cho đẩy vào lịch ôn. */
export function WeakCasesCard({ entries }: { entries: SolveHistoryEntry[] }) {
  const { t } = useLanguage();
  const timed = useMemo(
    () =>
      entries.filter(entry => {
        const event = normalizeTimerEventId(entry.eventId);
        return (event === "333" || event === "333oh") && entry.moveTimes?.length;
      }),
    [entries]
  );
  const [state, setState] = useState<State>({ status: "loading" });
  const [queued, setQueued] = useState<Set<string>>(new Set());
  const [justAdded, setJustAdded] = useState<number | null>(null);

  useEffect(() => {
    if (!timed.length) return;
    let cancelled = false;
    void import("@/features/cfop/lib/cfopCatalog").then(({ CFOP_CATALOG }) => {
      if (cancelled) return;
      const samples = collectCaseSamples(timed, {
        oll: CFOP_CATALOG.filter(item => item.family === "oll"),
        pll: CFOP_CATALOG.filter(item => item.family === "pll"),
      });
      const weak = detectWeakCases(samples);
      setState({ status: "ready", weak, analysed: Math.min(timed.length, WEAK_CASE_WINDOW) });
      setQueued(weakCaseQueued(weak));
    });
    return () => {
      cancelled = true;
    };
  }, [timed]);

  if (!timed.length) return null;
  const weak = state.status === "ready" ? state.weak : [];
  const waiting = weak.filter(item => !queued.has(`${item.family}:${item.id}`));

  const addAll = () => {
    const added = queueWeakCasesForReview(waiting.map(item => ({ family: item.family, id: item.id, ms: item.medianMs })));
    setJustAdded(added);
    setQueued(weakCaseQueued(weak));
  };

  return (
    <section className="rounded-card bg-surface p-5 sm:p-6" aria-labelledby="weak-cases-title">
      <h3 id="weak-cases-title" className="text-sm font-semibold tracking-tight">
        {t("timer.weak.title")}
      </h3>
      <p className="mt-1 mb-0 text-sm text-muted">{t("timer.weak.hint")}</p>
      {state.status === "loading" ? (
        <p className="mt-4 mb-0 text-sm text-muted">{t("timer.weak.loading")}</p>
      ) : weak.length ? (
        <>
          <ul className="m-0 mt-4 flex list-none flex-col gap-2 p-0">
            {weak.map(item => {
              const isQueued = queued.has(`${item.family}:${item.id}`);
              return (
                <li key={`${item.family}:${item.id}`} className="flex flex-wrap items-center justify-between gap-2 rounded-panel bg-surface-2 px-3 py-2 text-sm">
                  <span className="min-w-0 font-medium text-ink">
                    {item.name}
                    <span className="ml-2 text-xs font-normal text-muted">
                      {t("timer.weak.samples", { count: item.samples })}
                    </span>
                  </span>
                  <span className="tabular-nums text-ink">
                    <b>{seconds(item.medianMs)}</b>
                    <span className="ml-2 text-xs text-muted">
                      {t("timer.weak.slower", { value: formatSolveTime(item.excessMs).replace(/^00:/, "") })}
                    </span>
                    {isQueued ? <span className="ml-2 rounded-full bg-success-soft px-2 py-0.5 text-xs font-semibold text-success">{t("timer.weak.queued")}</span> : null}
                  </span>
                </li>
              );
            })}
          </ul>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button variant="primary" size="md" type="button" disabled={!waiting.length} onClick={addAll}>
              {t("timer.weak.addAll", { count: waiting.length })}
            </Button>
            <Link href="/learn/review" className={buttonClass("secondary", "md")}>
              {t("timer.weak.openStudy")}
            </Link>
            {justAdded !== null ? (
              <span role="status" className="text-sm text-muted">
                {t("timer.weak.added", { count: justAdded })}
              </span>
            ) : null}
          </div>
          <p className="mt-3 mb-0 text-xs text-muted">{t("timer.weak.method", { count: state.status === "ready" ? state.analysed : 0 })}</p>
        </>
      ) : (
        <p className="mt-4 mb-0 text-sm text-muted">{t("timer.weak.none", { count: state.analysed })}</p>
      )}
    </section>
  );
}
