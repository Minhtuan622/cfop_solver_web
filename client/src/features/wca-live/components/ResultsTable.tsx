import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/contexts/LanguageContext";
import { flagEmoji } from "@/features/wca/lib/wcaCalendar";
import { usePhoneRows } from "@/features/wca/lib/usePhoneRows";
import type { WcaLiveAttempt, WcaLiveRow } from "@shared/wcaLive";

// Same markup and spacing as the official results table (CompetitionResultsView › RoundTable),
// plus the trimmed best/worst attempts of an average of 5.

function RecordTag({ value }: { value: string | null }) {
  if (!value) return null;
  return <span className="ml-1 rounded-full bg-danger-soft px-1.5 py-0.5 text-xs font-bold text-danger">{value}</span>;
}

function Attempt({ attempt }: { attempt: WcaLiveAttempt }) {
  const text = attempt.text ?? "—";
  if (!attempt.mark) return <span>{text}</span>;
  return (
    <span className={cn("font-semibold", attempt.mark === "best" ? "text-success" : "text-danger")}>({text})</span>
  );
}

type Props = { rows: WcaLiveRow[]; large?: boolean };

export function ResultsTable({ rows, large = false }: Props) {
  const { t } = useLanguage();
  const cap = usePhoneRows(rows);
  if (rows.length === 0) return <p className="m-0 text-sm text-muted">{t("live.empty")}</p>;
  const visible = large ? rows : cap.visible;
  const cell = large ? "py-3 pr-8" : "py-1 pr-3";
  return (
    <div className="w-full overflow-x-auto">
      <table className={cn("w-full text-left", large ? "text-3xl" : "text-sm")}>
        <thead>
          <tr className={cn("text-muted", large ? "text-lg" : "text-xs")}>
            <th scope="col" className={cn(cell, "font-semibold")}>#</th>
            <th scope="col" className={cn(cell, "font-semibold")}>{t("wcax.col.name")}</th>
            <th scope="col" className={cn(cell, "font-semibold")}>{t("wcax.col.best")}</th>
            <th scope="col" className={cn(cell, "font-semibold")}>{t("wcax.col.average")}</th>
            <th scope="col" className={cn(large ? "py-3" : "py-1", "font-semibold")}>{t("wcax.col.attempts")}</th>
          </tr>
        </thead>
        <tbody>
          {visible.map(row => (
            <tr key={`${row.position}-${row.name}`} className="odd:bg-surface-2/60">
              <td className={cn(cell, "tabular-nums text-muted")}>{row.position}</td>
              <td className={cell}>
                {row.name}{" "}
                {row.countryIso2 ? (
                  <span className={cn("text-muted", large ? "text-2xl" : "text-xs")}>{flagEmoji(row.countryIso2)}</span>
                ) : null}
              </td>
              <td className={cn(cell, "tabular-nums")}>{row.best ?? "—"}</td>
              <td className={cn(cell, "tabular-nums")}>
                {row.average ?? "—"}
                <RecordTag value={row.record} />
              </td>
              <td className={cn(large ? "py-3 text-2xl" : "py-1 text-xs", "whitespace-nowrap tabular-nums text-muted")}>
                <span className={cn("inline-flex", large ? "gap-6" : "gap-1.5")}>
                  {row.attempts.map((attempt, i) => (
                    <Attempt key={i} attempt={attempt} />
                  ))}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {!large && cap.hidden > 0 ? (
        <Button type="button" variant="soft" size="sm" className="mt-3 w-full" onClick={cap.showAll}>
          {t("live.showMore", { count: cap.hidden })}
        </Button>
      ) : null}
    </div>
  );
}
