import { formatNumber, localeOf } from "@/lib/locale";
import { useMemo, useState } from "react";
import { Select } from "@/components/ui/Select";
import { useLanguage } from "@/contexts/LanguageContext";
import { readStoredValue, writeStoredValue } from "@/lib/browserStorage";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import { cn } from "@/lib/utils";
import { defaultSubXTarget, percent, subXStats } from "../lib/subX";

const TARGET_KEY = "cfop-history-subx-target";

export function storedSubXTarget() {
  const value = Number(readStoredValue(TARGET_KEY));
  return Number.isInteger(value) && value > 0 && value <= 600 ? value : null;
}

/** Tỉ lệ lượt dưới một mốc giây (sub-X) trong 100 lượt gần nhất, so với 100 lượt trước đó. */
export function SubXTile({ entries, className, onTargetChange }: { entries: SolveHistoryEntry[]; className?: string; onTargetChange?: (target: number) => void }) {
  const { language, t } = useLanguage();
  const fallback = useMemo(() => defaultSubXTarget(entries), [entries]);
  const [chosen, setChosen] = useState<number | null>(storedSubXTarget);
  const target = chosen ?? fallback;
  const stats = useMemo(() => (target === null ? null : subXStats(entries, target)), [entries, target]);
  if (target === null || !stats) return null;
  const base = fallback ?? target;
  const options = Array.from(new Set([...Array.from({ length: 9 }, (_, index) => base - 4 + index), target]))
    .filter(value => value > 0)
    .sort((left, right) => left - right);
  const recent = percent(stats.recent);
  const before = stats.previous ? percent(stats.previous) : null;
  const delta = before === null ? null : recent - before;
  return (
    <section aria-label={t("history.subx.title")} className={cn("min-w-0 rounded-card bg-surface p-5 sm:p-6", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p data-tile-title className="m-0 text-xs font-semibold text-muted">{t("history.subx.title")}</p>
        <Select
          id="history-subx-target"
          aria-label={t("history.subx.targetLabel")}
          className="w-28"
          value={String(target)}
          onChange={event => {
            const next = Number(event.target.value);
            setChosen(next);
            onTargetChange?.(next);
            writeStoredValue(TARGET_KEY, String(next));
          }}
        >
          {options.map(value => (
            <option key={value} value={String(value)}>
              {t("history.subx.option", { seconds: value })}
            </option>
          ))}
        </Select>
      </div>
      <p className="m-0 mt-3 font-display text-4xl font-bold tabular-nums tracking-tight text-ink">{stats.recent.total ? `${recent}%` : "—"}</p>
      <p className="m-0 mt-1 text-sm text-ink">{t("history.subx.recent", { seconds: target, count: stats.recent.total })}</p>
      <p className="m-0 mt-1 text-xs text-muted">
        {before !== null && stats.previous ? (
          <>
            {t("history.subx.previous", { count: stats.previous.total, percent: before })}
            {delta ? <span className={cn("ml-1 font-semibold", delta > 0 ? "text-success" : "text-danger")}>{`${delta > 0 ? "+" : "−"}${Math.abs(delta)}%`}</span> : null}
            {" · "}
          </>
        ) : null}
        {t("history.subx.all", { count: formatNumber(stats.allUnder, localeOf(language)), seconds: target })}
      </p>
    </section>
  );
}
