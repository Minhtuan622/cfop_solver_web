import { cn } from "@/lib/utils";
import { useLanguage } from "@/contexts/LanguageContext";
import { flagEmoji } from "@/features/wca/lib/wcaCalendar";
import type { WcaLiveAttempt, WcaLiveRow } from "@shared/wcaLive";

const PODIUM = ["bg-tile-yellow text-on-tile-light", "bg-surface-3 text-ink", "bg-tile-orange/35 text-ink"];

function Rank({ position, large }: { position: number; large: boolean }) {
  const podium = PODIUM[position - 1];
  return (
    <span
      className={cn(
        "inline-grid shrink-0 place-items-center rounded-full font-display font-bold tabular-nums",
        large ? "size-14 text-2xl" : "size-8 text-sm",
        podium ?? "text-muted"
      )}
    >
      {position}
    </span>
  );
}

function Attempt({ attempt, large, compact = false }: { attempt: WcaLiveAttempt; large: boolean; compact?: boolean }) {
  const text = attempt.text ?? "—";
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-full tabular-nums",
        large ? "min-w-28 px-3 py-1" : compact ? "py-1" : "min-w-16 px-2 py-0.5",
        attempt.mark === "best" && "bg-success-soft font-semibold text-success",
        attempt.mark === "worst" && "bg-danger-soft font-semibold text-danger",
        !attempt.mark && (attempt.text ? "text-ink" : "text-muted/60")
      )}
    >
      {attempt.mark ? `(${text})` : text}
    </span>
  );
}

function Record({ row, large }: { row: WcaLiveRow; large: boolean }) {
  if (!row.record) return null;
  return (
    <span
      className={cn(
        "rounded-full bg-tile-red px-2 py-0.5 align-middle font-sans font-semibold leading-none text-on-tile",
        large ? "ml-3 text-base" : "ml-2 text-[10px]"
      )}
    >
      {row.record}
    </span>
  );
}

function Name({ row }: { row: WcaLiveRow }) {
  const flag = row.countryIso2 ? flagEmoji(row.countryIso2) : "";
  return (
    <span className="min-w-0 truncate font-semibold">
      {flag ? <span className="mr-2" aria-hidden="true">{flag}</span> : null}
      {row.name}
    </span>
  );
}

export function TrimLegend() {
  const { t } = useLanguage();
  return (
    <p className="m-0 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted">
      <span className="inline-flex items-center gap-2">
        <span className="rounded-full bg-success-soft px-2 py-0.5 font-semibold text-success">( )</span>
        {t("live.legend.best")}
      </span>
      <span className="inline-flex items-center gap-2">
        <span className="rounded-full bg-danger-soft px-2 py-0.5 font-semibold text-danger">( )</span>
        {t("live.legend.worst")}
      </span>
      <span>{t("live.legend.note")}</span>
    </p>
  );
}

type Props = { rows: WcaLiveRow[]; large?: boolean };

export function ResultsTable({ rows, large = false }: Props) {
  const { t } = useLanguage();
  if (rows.length === 0)
    return <p className="m-0 rounded-card bg-surface py-16 text-center text-muted">{t("live.empty")}</p>;
  return (
    <>
      <div className={cn(large ? "" : "rounded-card bg-surface p-2 max-sm:hidden sm:p-3")}>
        <table className={cn("w-full border-separate border-spacing-0 tabular-nums", large ? "text-4xl" : "text-sm")}>
          <thead>
            <tr className={cn("text-left text-muted", large ? "text-lg" : "text-xs")}>
              <th className={cn("font-medium", large ? "w-24 px-3 pb-4" : "w-14 px-3 pb-2 pt-2")}>#</th>
              <th className={cn("font-medium", large ? "px-3 pb-4" : "px-3 pb-2 pt-2")}>{t("live.col.name")}</th>
              <th className={cn("text-center font-medium", large ? "px-3 pb-4" : "px-3 pb-2 pt-2")} colSpan={5}>
                {t("live.col.attempts")}
              </th>
              <th className={cn("text-right font-medium", large ? "px-3 pb-4" : "px-4 pb-2 pt-2")}>{t("live.col.average")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr
                key={`${row.position}-${row.name}`}
                className={cn(
                  "transition-colors",
                  large ? index % 2 === 1 && "bg-surface/60" : "hover:bg-surface-2"
                )}
              >
                <td className={cn("rounded-l-2xl", large ? "px-3 py-3" : "px-3 py-2.5")}>
                  <Rank position={row.position} large={large} />
                </td>
                <td className={cn("w-[32%]", large ? "px-3 py-3" : "px-3 py-2.5")}>
                  <div className="flex min-w-0 items-center">
                    <Name row={row} />
                  </div>
                </td>
                {row.attempts.map((attempt, i) => (
                  <td key={i} className={cn("text-center", large ? "px-1 py-3" : "px-0.5 py-2.5")}>
                    <Attempt attempt={attempt} large={large} />
                  </td>
                ))}
                <td className={cn("whitespace-nowrap rounded-r-2xl text-right", large ? "px-3 py-3" : "px-4 py-2.5")}>
                  <span className={cn("font-display font-bold tracking-tight", large ? "text-6xl" : "text-2xl")}>
                    {row.average ?? "—"}
                  </span>
                  <Record row={row} large={large} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {large ? null : (
        <ul className="m-0 flex list-none flex-col gap-2 p-0 sm:hidden">
          {rows.map(row => (
            <li key={`${row.position}-${row.name}`} className="rounded-card bg-surface px-4 py-3.5">
              <div className="flex items-center gap-3">
                <Rank position={row.position} large={false} />
                <div className="flex min-w-0 flex-1 items-center">
                  <Name row={row} />
                </div>
                <span className="shrink-0 whitespace-nowrap">
                  <span className="font-display text-2xl font-bold tracking-tight tabular-nums">{row.average ?? "—"}</span>
                  <Record row={row} large={false} />
                </span>
              </div>
              <div className="mt-2.5 grid grid-cols-5 gap-1 text-[13px]">
                {row.attempts.map((attempt, i) => (
                  <Attempt key={i} attempt={attempt} large={false} compact />
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
