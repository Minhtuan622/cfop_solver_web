import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/contexts/LanguageContext";
import { flagEmoji } from "@/features/wca/lib/wcaCalendar";
import { usePhoneRows } from "@/features/wca/lib/usePhoneRows";
import type { WcaLiveAttempt, WcaLiveRow } from "@shared/wcaLive";

const MEDAL_TONE = ["bg-warning-soft text-ink", "bg-surface-3 text-ink", "bg-primary-soft text-ink"];

function Rank({ position, large }: { position: number; large: boolean }) {
  const medal = MEDAL_TONE[position - 1];
  return (
    <span
      className={cn(
        "inline-grid place-items-center rounded-full tabular-nums",
        large ? "size-12" : "size-6 text-xs",
        medal ? cn(medal, "font-semibold") : "text-muted"
      )}
    >
      {position}
    </span>
  );
}

function Attempt({ attempt }: { attempt: WcaLiveAttempt }) {
  if (!attempt.text) return <span className="text-muted/50">—</span>;
  if (!attempt.mark) return <span>{attempt.text}</span>;
  return (
    <span
      className={cn(
        "rounded-full px-1.5 py-px",
        attempt.mark === "best" ? "bg-success-soft text-success" : "bg-danger-soft text-danger"
      )}
    >
      ({attempt.text})
    </span>
  );
}

function RecordTag({ value, large }: { value: string | null; large?: boolean }) {
  if (!value) return null;
  return (
    <span
      className={cn(
        "ml-1.5 rounded-full bg-danger-soft font-bold text-danger",
        large ? "px-2 py-0.5 text-lg" : "px-1.5 py-0.5 text-xs"
      )}
    >
      {value}
    </span>
  );
}

function Flag({ iso2 }: { iso2: string | null }) {
  const flag = iso2 ? flagEmoji(iso2) : "";
  return flag ? <span className="ml-1.5 text-muted" aria-hidden="true">{flag}</span> : null;
}

type Props = { rows: WcaLiveRow[]; large?: boolean };

export function ResultsTable({ rows, large = false }: Props) {
  const { t } = useLanguage();
  const cap = usePhoneRows(rows);
  if (rows.length === 0)
    return <p className="m-0 rounded-card bg-surface py-12 text-center text-sm text-muted">{t("live.empty")}</p>;

  const cell = large ? "px-4 py-3" : "px-3 py-1.5";
  const table = (
    <table className={cn("w-full border-separate border-spacing-0 text-left tabular-nums", large ? "text-3xl" : "text-sm")}>
      <thead>
        <tr className={cn("text-muted", large ? "text-base" : "text-xs")}>
          <th scope="col" className={cn(cell, "w-12 font-semibold")}>#</th>
          <th scope="col" className={cn(cell, "font-semibold")}>{t("live.col.name")}</th>
          <th scope="col" className={cn(cell, "font-semibold")}>{t("live.col.average")}</th>
          <th scope="col" className={cn(cell, "font-semibold")}>{t("live.col.best")}</th>
          <th scope="col" className={cn(cell, "font-semibold")}>{t("live.col.attempts")}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(row => (
          <tr key={`${row.position}-${row.name}`} className="odd:bg-surface-2/60">
            <td className={cn(cell, "rounded-l-xl")}>
              <Rank position={row.position} large={large} />
            </td>
            <td className={cell}>
              {row.name}
              <Flag iso2={row.countryIso2} />
            </td>
            <td className={cn(cell, "whitespace-nowrap font-semibold")}>
              {row.average ?? "—"}
              <RecordTag value={row.record} large={large} />
            </td>
            <td className={cn(cell, "whitespace-nowrap")}>{row.best ?? "—"}</td>
            <td className={cn(cell, "rounded-r-xl whitespace-nowrap text-muted", large ? "text-2xl" : "text-xs")}>
              <span className={cn("inline-grid justify-items-start", large ? "grid-cols-[repeat(5,9rem)]" : "grid-cols-[repeat(5,4.25rem)]")}>
                {row.attempts.map((attempt, i) => (
                  <Attempt key={i} attempt={attempt} />
                ))}
              </span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );

  if (large) return table;

  return (
    <>
      <div className="rounded-card bg-surface p-3 max-sm:hidden sm:p-4">{table}</div>
      <div className="rounded-card bg-surface p-2 sm:hidden">
        <ol className="m-0 list-none p-0">
          {cap.visible.map(row => (
            <li key={`${row.position}-${row.name}`} className="rounded-xl px-2.5 py-2 odd:bg-surface-2/60">
              <div className="flex items-center gap-2.5 text-sm">
                <Rank position={row.position} large={false} />
                <span className="min-w-0 flex-1 truncate">
                  {row.name}
                  <Flag iso2={row.countryIso2} />
                </span>
                <span className="shrink-0 whitespace-nowrap font-semibold tabular-nums">
                  {row.average ?? row.best ?? "—"}
                  <RecordTag value={row.record} />
                </span>
              </div>
              <div className="mt-1 grid grid-cols-5 justify-items-start pl-[2.125rem] text-xs tabular-nums text-muted">
                {row.attempts.map((attempt, i) => (
                  <Attempt key={i} attempt={attempt} />
                ))}
              </div>
            </li>
          ))}
        </ol>
        {cap.hidden > 0 ? (
          <Button type="button" variant="soft" size="sm" className="mt-2 w-full" onClick={cap.showAll}>
            {t("live.showMore", { count: cap.hidden })}
          </Button>
        ) : null}
      </div>
    </>
  );
}
