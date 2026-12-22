import { useMemo } from "react";
import { effectiveTime, type SolveHistoryEntry } from "@/lib/solveHistory";
import { meanOfThree, metricEvidence } from "@/lib/timerRecords";
import { progressSeries, TIMER_AVERAGE_SIZES } from "./timerAnalysis";

const AVERAGES = TIMER_AVERAGE_SIZES;

export type TimerAverages = Record<
  `ao${(typeof AVERAGES)[number]}` | "mo3",
  number | null | undefined
>;

export function useTimerMetrics(visibleEntries: SolveHistoryEntry[], isMultiBlind: boolean) {
  const progress = useMemo(
    () => progressSeries(visibleEntries),
    [visibleEntries]
  );
  const pb = useMemo(() => {
    if (isMultiBlind) return metricEvidence(visibleEntries, "pb").value;
    // Vòng lặp thay vì Math.min(...values): lịch sử tới 10.000 lượt không nên trải hết vào một lời gọi.
    let best: number | undefined;
    for (const entry of visibleEntries) {
      const value = effectiveTime(entry);
      if (value !== null && (best === undefined || value < best)) best = value;
    }
    return best;
  }, [isMultiBlind, visibleEntries]);
  const averages = useMemo(
    () =>
      isMultiBlind
        ? (Object.fromEntries(
            AVERAGES.map(size => [`ao${size}`, undefined])
          ) as TimerAverages)
        : ({
            ...Object.fromEntries(
              AVERAGES.map(size => [`ao${size}`, progress.at(-1)?.[`ao${size}`]])
            ),
            mo3: meanOfThree(visibleEntries.slice(0, 3)),
          } as TimerAverages),
    [isMultiBlind, progress, visibleEntries]
  ) as TimerAverages;
  return { progress, pb, averages };
}
