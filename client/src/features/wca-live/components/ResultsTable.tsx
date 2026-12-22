import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/contexts/LanguageContext";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { flagEmoji } from "@/features/wca/lib/wcaCalendar";
import type { WcaLiveAttempt, WcaLiveRoundResults, WcaLiveRow } from "@shared/wcaLive";
import { countryName, LIVE_VISIBLE_ROWS, liveStats, rankTone, recordClass, type LiveStat } from "../lib/liveTable";
import { EmptyState } from "@/components/ui/StudioFeedback";

// Column layout follows WCA Live's round table: # · Name · Country · 1–5 · Average · Best.
// Phones keep # · Name · stats and open a sheet with the attempts on tap.

export function RecordTag({ tag, className }: { tag: string | null; className?: string }) {
  if (!tag) return null;
  return (
    <span className={cn("rounded px-1 py-px text-[0.65em] font-bold leading-none", recordClass(tag), className)}>
      {tag}
    </span>
  );
}

export function AttemptText({ attempt }: { attempt: WcaLiveAttempt }) {
  const text = attempt.text ?? "";
  if (!attempt.mark) return <>{text}</>;
  return (
    <span className={cn("font-semibold", attempt.mark === "best" ? "text-success" : "text-danger")}>({text})</span>
  );
}

export function StatValue({ row, stat }: { row: WcaLiveRow; stat: LiveStat }) {
  return (
    <span className="relative inline-flex items-start gap-1">
      {row[stat.key] ?? ""}
      <RecordTag tag={row[stat.recordKey]} className="-mt-1" />
    </span>
  );
}

type Props = { data: WcaLiveRoundResults; eventId: string };

export function ResultsTable({ data, eventId }: Props) {
  const { t, language } = useLanguage();
  const phone = useMediaQuery("(max-width: 639px)");
  const [showAll, setShowAll] = useState(false);
  const [selected, setSelected] = useState<WcaLiveRow | null>(null);
  const { rows, attemptCount } = data;
  if (rows.length === 0) return <EmptyState compact title={t("live.empty")} />;

  const stats = liveStats(attemptCount, data.sortBy, eventId);
  const visible = showAll ? rows : rows.slice(0, LIVE_VISIBLE_ROWS);
  const hidden = rows.length - visible.length;
  const statLabel = (stat: LiveStat) => t(stat.key === "average" ? "live.col.average" : "live.col.best");
  const cell = "py-1.5 px-2 last:pr-3";

  return (
    <div className="w-full overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="whitespace-nowrap text-xs text-muted">
            <th scope="col" className="w-10 py-1.5 pr-2 text-right font-semibold">#</th>
            <th scope="col" className={cn(cell, "font-semibold")}>{t("live.col.name")}</th>
            <th scope="col" className={cn(cell, "font-semibold max-lg:hidden")}>{t("live.col.country")}</th>
            {Array.from({ length: attemptCount }, (_, i) => (
              <th key={i} scope="col" className={cn(cell, "text-right font-semibold max-sm:hidden")}>
                {i + 1}
              </th>
            ))}
            {stats.map(stat => (
              <th key={stat.key} scope="col" className={cn(cell, "text-right font-semibold")}>
                {statLabel(stat)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {visible.map(row => (
            <tr
              key={`${row.position ?? "-"}-${row.name}`}
              className={cn("odd:bg-surface-2/60", phone && "cursor-pointer")}
              onClick={phone ? () => setSelected(row) : undefined}
            >
              <td className={cn("w-10 py-1.5 pr-2 text-right tabular-nums", rankTone(row))}>
                {row.position ?? ""}
              </td>
              <td className={cn(cell, "max-w-40 truncate sm:max-w-64")} translate="no">
                {row.countryIso2 ? (
                  <span className="mr-1.5 lg:hidden" title={countryName(row.countryIso2, language)}>
                    {flagEmoji(row.countryIso2)}
                  </span>
                ) : null}
                {row.name}
              </td>
              <td className={cn(cell, "whitespace-nowrap text-muted max-lg:hidden")}>
                {row.countryIso2 ? `${flagEmoji(row.countryIso2)} ${countryName(row.countryIso2, language)}` : ""}
              </td>
              {row.attempts.map((attempt, i) => (
                <td key={i} className={cn(cell, "whitespace-nowrap text-right tabular-nums max-sm:hidden")}>
                  <AttemptText attempt={attempt} />
                </td>
              ))}
              {stats.map((stat, i) => (
                <td
                  key={stat.key}
                  className={cn(cell, "whitespace-nowrap text-right tabular-nums", i === 0 && "font-semibold")}
                >
                  <StatValue row={row} stat={stat} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {hidden > 0 ? (
        <div className="mt-3 flex justify-center">
          <Button type="button" variant="soft" size="sm" onClick={() => setShowAll(true)}>
            {t("live.showMore", { count: hidden })}
          </Button>
        </div>
      ) : null}
      <Sheet open={selected !== null} onOpenChange={open => !open && setSelected(null)} title={selected?.name ?? ""}>
        {selected ? <ResultDetail row={selected} stats={stats} statLabel={statLabel} /> : null}
      </Sheet>
    </div>
  );
}

function ResultDetail({
  row,
  stats,
  statLabel,
}: {
  row: WcaLiveRow;
  stats: LiveStat[];
  statLabel: (stat: LiveStat) => string;
}) {
  const { t, language } = useLanguage();
  const item = "flex items-baseline justify-between gap-4 py-2";
  return (
    <dl className="m-0 flex flex-col px-5 pb-4 text-sm">
      <div className={item}>
        <dt className="text-muted">{t("live.col.rank")}</dt>
        <dd className="m-0">
          <span className={cn("inline-block min-w-7 rounded-md px-1.5 text-center font-semibold tabular-nums", rankTone(row))}>
            {row.position ?? "—"}
          </span>
        </dd>
      </div>
      {row.countryIso2 ? (
        <div className={item}>
          <dt className="text-muted">{t("live.col.country")}</dt>
          <dd className="m-0">
            {flagEmoji(row.countryIso2)} {countryName(row.countryIso2, language)}
          </dd>
        </div>
      ) : null}
      <div className={item}>
        <dt className="shrink-0 text-muted">{t("live.detail.attempts")}</dt>
        <dd className="m-0 flex flex-wrap justify-end gap-x-3 tabular-nums">
          {row.attempts.map((attempt, i) => (
            <span key={i}>{attempt.text ? <AttemptText attempt={attempt} /> : "—"}</span>
          ))}
        </dd>
      </div>
      {stats.map((stat, i) => (
        <div key={stat.key} className={item}>
          <dt className="text-muted">{statLabel(stat)}</dt>
          <dd className={cn("m-0 tabular-nums", i === 0 && "font-semibold")}>
            <StatValue row={row} stat={stat} />
          </dd>
        </div>
      ))}
    </dl>
  );
}
