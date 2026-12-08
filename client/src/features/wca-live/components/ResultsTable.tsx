import { cn } from "@/lib/utils";
import { useLanguage } from "@/contexts/LanguageContext";
import type { LiveResultRow } from "../lib/types";

function Badges({ row, small }: { row: LiveResultRow; small?: boolean }) {
  const base = cn(
    "ml-2 inline-flex items-center rounded-full px-2 py-0.5 align-middle font-sans font-semibold leading-none",
    small ? "text-[10px]" : "text-xs"
  );
  return (
    <>
      {row.record ? <span className={cn(base, "bg-tile-red text-on-tile")}>{row.record}</span> : null}
      {row.personalBest ? <span className={cn(base, "bg-success text-on-success")}>PB</span> : null}
    </>
  );
}

function rowTone(row: LiveResultRow) {
  if (row.position === 1) return "bg-tile-yellow/40";
  if (row.position === 2) return "bg-tile-blue/15";
  if (row.position === 3) return "bg-tile-orange/25";
  return "bg-surface";
}

type Props = { rows: LiveResultRow[]; large?: boolean };

export function ResultsTable({ rows, large = false }: Props) {
  const { t } = useLanguage();
  if (rows.length === 0)
    return <p className="m-0 py-16 text-center text-muted">{t("live.empty")}</p>;
  const cell = large ? "px-4 py-5 text-4xl" : "px-4 py-4 text-base";
  const avg = large ? "text-5xl" : "text-2xl";
  return (
    <>
      <div className={cn("max-sm:hidden", large && "!block")}>
        <table className="w-full border-separate border-spacing-y-2 tabular-nums">
          <thead>
            <tr className={cn("text-left text-muted", large ? "text-lg" : "text-xs")}>
              <th className="w-12 px-4 font-medium">#</th>
              <th className="px-4 font-medium">{t("live.col.name")}</th>
              {[1, 2, 3, 4, 5].map(n => (
                <th key={n} className="px-4 text-right font-medium">{n}</th>
              ))}
              <th className="px-4 text-right font-medium">{t("live.col.average")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(row => (
              <tr key={row.position} className={cn("transition-colors duration-700", rowTone(row))}>
                <td className={cn(cell, "rounded-l-2xl text-muted", large && "text-3xl")}>{row.position}</td>
                <td className={cn(cell, "font-semibold")}>{row.name}</td>
                {row.attempts.map((a, i) => (
                  <td key={i} className={cn(cell, "text-right", a === "DNF" && "text-muted")}>{a ?? "—"}</td>
                ))}
                <td className={cn(cell, "rounded-r-2xl text-right")}>
                  <span className={cn("font-display font-bold tracking-tight", avg)}>{row.average ?? "—"}</span>
                  <Badges row={row} small={!large} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className={cn("m-0 flex list-none flex-col gap-2 p-0 sm:hidden", large && "!hidden")}>
        {rows.map(row => (
          <li key={row.position} className={cn("rounded-2xl p-4", rowTone(row))}>
            <div className="flex items-baseline justify-between gap-3">
              <p className="m-0 min-w-0 truncate font-semibold">
                <span className="mr-2 text-muted">{row.position}</span>
                {row.name}
              </p>
              <p className="m-0 shrink-0 tabular-nums">
                <span className="font-display text-2xl font-bold tracking-tight">{row.average ?? "—"}</span>
                <Badges row={row} small />
              </p>
            </div>
            <div className="mt-3 grid grid-cols-5 gap-1.5 text-center text-sm tabular-nums">
              {row.attempts.map((a, i) => (
                <span key={i} className="rounded-xl bg-canvas/70 py-1.5">{a ?? "—"}</span>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
