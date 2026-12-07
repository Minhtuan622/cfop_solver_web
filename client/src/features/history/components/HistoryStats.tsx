import { useLanguage } from "@/contexts/LanguageContext";
import { formatSolveTime, type SolveHistoryEntry } from "@/lib/solveHistory";
import { average } from "../lib/historyView";

/** Một hàng số liệu của danh sách đang lọc: tốt nhất, trung bình, hợp lệ, phạt. */
export function HistoryStats({ filtered, valid }: { filtered: SolveHistoryEntry[]; valid: number[] }) {
  const { t } = useLanguage();
  const best = valid.length ? Math.min(...valid) : 0;
  const dnf = filtered.filter(item => item.penalty === "DNF").length;
  const plusTwo = filtered.filter(item => item.penalty === "+2").length;
  const items = [
    [t("history.bestSingle"), formatSolveTime(best)],
    [t("history.filteredAverage"), formatSolveTime(average(valid))],
    [t("history.validSolves"), `${valid.length}/${filtered.length}`],
    [t("history.penalties"), `+2 ${plusTwo} · DNF ${dnf}`],
  ] as const;
  return (
    <dl aria-label={t("history.metricsLabel")} className="m-0 grid grid-cols-3 gap-2 sm:grid-cols-4">
      {items.map(([label, value], index) => (
        <div key={label} className={`px-2 py-2 sm:px-3${index === 3 ? " max-sm:hidden" : ""}`}>
          <dt className="text-xs leading-tight font-semibold text-muted">{label}</dt>
          <dd className="m-0 mt-0.5 font-display text-xl font-bold tabular-nums sm:text-2xl xl:text-3xl tracking-tight text-ink">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
