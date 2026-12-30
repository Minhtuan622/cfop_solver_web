import { ScrollableTable } from "@/components/common/ScrollableTable";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { ChevronRight } from "@/components/ui/Icon";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/contexts/LanguageContext";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { flagEmoji } from "@/features/wca/lib/wcaCalendar";
import type { WcaLiveRoundResults } from "@shared/wcaLive";
import { countryName, LIVE_VISIBLE_ROWS, liveRowKeys, liveStats, rankTone, type LiveStat } from "../lib/liveTable";
import { AttemptText, StatValue } from "./LiveValues";
import { rowLabel, useLiveRowSheet } from "./LiveRowSheet";
import { EmptyState } from "@/components/ui/StudioFeedback";

// Column layout follows WCA Live's round table: # · Name · Country · 1–5 · Average · Best.
// Phones keep # · Name · stats and open a sheet with the attempts on tap.

type Props = { data: WcaLiveRoundResults; eventId: string };

export function ResultsTable({ data, eventId }: Props) {
  const { t, language } = useLanguage();
  const phone = useMediaQuery("(max-width: 639px)");
  const [showAll, setShowAll] = useState(false);
  const sheet = useLiveRowSheet(data, eventId);
  const { rows, attemptCount } = data;
  if (rows.length === 0) return <EmptyState compact title={t("live.empty")} />;

  const stats = liveStats(attemptCount, data.sortBy, eventId);
  const keys = liveRowKeys(rows);
  const visible = showAll ? rows : rows.slice(0, LIVE_VISIBLE_ROWS);
  const hidden = rows.length - visible.length;
  const statLabel = (stat: LiveStat) => t(stat.key === "average" ? "live.col.average" : "live.col.best");
  const cell = "py-1.5 px-2 last:pr-3";

  return (
    <div className="w-full">
      <ScrollableTable label={t("wcax.section.results")}>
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
          {visible.map((row, index) => (
            // Chạm đâu trên hàng cũng mở; nút ở ô tên cho bàn phím và trình đọc, cú bấm của nó nổi lên hàng nên chỉ mở một lần.
            <tr
              key={keys[index]}
              className={cn("odd:bg-surface-2/60", phone && "cursor-pointer")}
              onClick={phone ? event => sheet.open(keys[index]!, event.currentTarget.querySelector("button")) : undefined}
            >
              <td className={cn("w-10 py-1.5 pr-2 text-right tabular-nums", rankTone(row))}>
                {row.position ?? ""}
              </td>
              {phone ? (
                <td className="w-full max-w-0 px-2" translate="no">
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    aria-label={rowLabel(row, t)}
                    className="flex h-11 w-full items-center gap-1.5 rounded-lg text-left focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
                  >
                    {row.countryIso2 ? <span aria-hidden="true">{flagEmoji(row.countryIso2)}</span> : null}
                    <span className="min-w-0 truncate">{row.name}</span>
                    <ChevronRight className="shrink-0 text-xs text-muted" aria-hidden="true" />
                  </button>
                </td>
              ) : (
                <td className={cn(cell, "max-w-40 truncate sm:max-w-64")} translate="no" title={row.name}>
                  {row.countryIso2 ? (
                    <span className="mr-1.5 lg:hidden" title={countryName(row.countryIso2, language)}>
                      {flagEmoji(row.countryIso2)}
                    </span>
                  ) : null}
                  {row.name}
                </td>
              )}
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
      </ScrollableTable>
      {hidden > 0 ? (
        <div className="mt-3 flex justify-center">
          <Button type="button" variant="soft" size="sm" onClick={() => setShowAll(true)}>
            {t("live.showMore", { count: hidden })}
          </Button>
        </div>
      ) : null}
      {sheet.node}
    </div>
  );
}
