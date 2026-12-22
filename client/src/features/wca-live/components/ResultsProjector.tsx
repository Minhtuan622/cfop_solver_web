import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/contexts/LanguageContext";
import { flagEmoji } from "@/features/wca/lib/wcaCalendar";
import type { WcaLiveRoundResults } from "@shared/wcaLive";
import { countryName, hasResult, liveStats, projectorScale, rankTone, type LiveStat } from "../lib/liveTable";
import { AttemptText, StatValue } from "./ResultsTable";

// Venue screens, like WCA Live's projector: pages that fit the screen, each held 10 s.
const PAGE_MS = 10_000;
const FADE_MS = 600;
const ROW_PX = 64;
const HEAD_PX = 48;

/** Rows that fit, and how far to shrink the board on a screen too narrow for its columns. */
function useFit(rowsData: WcaLiveRoundResults["rows"], attemptCount: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const update = () => setSize({ width: node.clientWidth, height: node.clientHeight });
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const scale = projectorScale(size.width, attemptCount, rowsData);
  const rows = size.height ? Math.max(3, Math.floor((size.height / scale - HEAD_PX) / ROW_PX)) : 10;
  return { ref, rows, scale };
}

export function ResultsProjector({ data, eventId }: { data: WcaLiveRoundResults; eventId: string }) {
  const { t, language } = useLanguage();
  const { ref, rows: perPage, scale } = useFit(data.rows, data.attemptCount);
  const [page, setPage] = useState(0);
  const [visible, setVisible] = useState(true);
  const rows = data.rows.filter(hasResult);
  const pageCount = Math.max(1, Math.ceil(rows.length / perPage));
  const current = page % pageCount;

  useEffect(() => {
    if (pageCount <= 1) return;
    const hide = window.setTimeout(() => setVisible(false), PAGE_MS - FADE_MS);
    const next = window.setTimeout(() => {
      setPage(p => (p + 1) % pageCount);
      setVisible(true);
    }, PAGE_MS);
    return () => {
      window.clearTimeout(hide);
      window.clearTimeout(next);
    };
  }, [page, pageCount]);

  const stats = liveStats(data.attemptCount, data.sortBy, eventId);
  const statLabel = (stat: LiveStat) => t(stat.key === "average" ? "live.col.average" : "live.col.best");
  const cell = "px-4 last:pr-0";

  return (
    <div ref={ref} className="h-full overflow-hidden">
      <table className="w-full text-left text-3xl" style={{ tableLayout: "fixed", zoom: scale }}>
        <colgroup>
          <col className="w-24" />
          <col className="w-[24%]" />
          <col className="w-[15%]" />
          {Array.from({ length: data.attemptCount }, (_, i) => (
            <col key={i} />
          ))}
          {stats.map(stat => (
            <col key={stat.key} className="w-44" />
          ))}
        </colgroup>
        <thead>
          <tr className="h-12 text-xl text-muted">
            <th scope="col" className="pr-4 text-right font-semibold">#</th>
            <th scope="col" className={cn(cell, "font-semibold")}>{t("live.col.name")}</th>
            <th scope="col" className={cn(cell, "font-semibold")}>{t("live.col.country")}</th>
            {Array.from({ length: data.attemptCount }, (_, i) => (
              <th key={i} scope="col" className={cn(cell, "text-right font-semibold")}>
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
        <tbody
          className="transition-opacity ease-out"
          style={{ opacity: visible ? 1 : 0, transitionDuration: `${FADE_MS}ms` }}
        >
          {rows.slice(current * perPage, current * perPage + perPage).map(row => (
            <tr key={`${row.position ?? "-"}-${row.name}`} className="h-16 odd:bg-surface-2/60">
              <td className={cn("pr-4 text-right tabular-nums", rankTone(row))}>{row.position ?? ""}</td>
              <td className={cn(cell, "truncate font-medium")} translate="no">{row.name}</td>
              <td className={cn(cell, "truncate text-2xl text-muted")}>
                {row.countryIso2 ? (
                  <>
                    <span className="text-3xl">{flagEmoji(row.countryIso2)}</span> {countryName(row.countryIso2, language)}
                  </>
                ) : null}
              </td>
              {row.attempts.map((attempt, i) => (
                <td key={i} className={cn(cell, "whitespace-nowrap text-right tabular-nums text-muted")}>
                  <AttemptText attempt={attempt} />
                </td>
              ))}
              {stats.map((stat, i) => (
                <td key={stat.key} className={cn(cell, "whitespace-nowrap text-right tabular-nums", i === 0 && "font-bold")}>
                  <StatValue row={row} stat={stat} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
