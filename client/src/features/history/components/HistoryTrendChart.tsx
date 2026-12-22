import { useLanguage } from "@/contexts/LanguageContext";
import { TrendPlot } from "./lazyPlots";
import { cn } from "@/lib/utils";
import type { HistoryTrendPoint } from "../lib/historyView";

export function HistoryTrendChart({
  chart,
  className,
  chartClassName,
}: {
  chart: HistoryTrendPoint[];
  className?: string;
  chartClassName?: string;
}) {
  const { t } = useLanguage();
  return (
    <section className={cn("flex flex-col rounded-card bg-surface p-4 sm:p-6", className)}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold tracking-tight mb-0">
          {t("history.trendTitle")}
        </h2>
        <div className="flex items-center gap-4 text-xs text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-0.5 w-4 rounded-full bg-primary/40" aria-hidden="true" />
            {t("history.timeLabel")}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1 w-4 rounded-full bg-primary" aria-hidden="true" />
            ao5
          </span>
        </div>
      </div>
      <div className={cn("mt-3 h-44 sm:mt-4 sm:h-56", chartClassName)}>
        <TrendPlot chart={chart} />
      </div>
    </section>
  );
}
