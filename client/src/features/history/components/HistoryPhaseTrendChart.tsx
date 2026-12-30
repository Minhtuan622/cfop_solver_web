import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { useLanguage } from "@/contexts/LanguageContext";
import type { SplitPhase } from "@/lib/solveHistory";
import { PHASE_TREND_ORDER, phaseSummary, type PhaseTrendRow } from "../lib/phaseTrend";
import { PhasePlot } from "./lazyPlots";
import { EmptyState } from "@/components/ui/StudioFeedback";

export function HistoryPhaseTrendChart({ rows }: { rows: PhaseTrendRow[] }) {
  const { t } = useLanguage();
  const [phase, setPhase] = useState<SplitPhase>("F2L");

  return (
    <section
      className="rounded-card bg-surface p-5 sm:p-6"
      data-testid="history-phase-trend"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold tracking-tight mb-0">
            {t("history.phaseTrendTitle")}
          </h2>
          <p className="mt-1 mb-0 text-sm text-muted">
            {t("history.phaseTrendHint", { count: String(rows.length) })}
          </p>
        </div>
      </div>

      {/* Trung bình của cả bốn giai đoạn nằm cạnh nhau để so được ngay; bấm một ô để xem đường của nó. */}
      <div className="mt-3 grid grid-cols-4 gap-2" role="group" aria-label={t("history.phaseTrendSelect")}>
        {PHASE_TREND_ORDER.map(item => {
          const { mean: average, count } = phaseSummary(rows, item);
          return (
            <Button
              key={item}
              variant={phase === item ? "selected" : "soft"}
              size="xs"
              className="h-auto flex-col gap-0 py-1.5"
              aria-pressed={phase === item}
              onClick={() => setPhase(item)}
            >
              <span>{item}</span>
              <span className="text-sm font-semibold tabular-nums">{average === null ? "—" : `${average.toFixed(2)}s`}</span>
              {rows.length > 0 ? <span className="text-xs text-muted">{t("history.phaseTrendSample", { count: String(count), total: String(rows.length) })}</span> : null}
            </Button>
          );
        })}
      </div>
      {rows.length ? (
        <>
          <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-0.5 w-4 rounded-full"
                aria-hidden="true"
                style={{ backgroundColor: "var(--chart-2)" }}
              />
              {t("history.recognition")}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-0.5 w-4 rounded-full"
                aria-hidden="true"
                style={{ backgroundColor: "var(--chart-1)" }}
              />
              {t("history.execution")}
            </span>
          </div>
          <div className="mt-3 h-56">
            <PhasePlot rows={rows} phase={phase} />
          </div>
        </>
      ) : (
        <EmptyState compact title={t("history.phaseTrendEmpty")} />
      )}
    </section>
  );
}
