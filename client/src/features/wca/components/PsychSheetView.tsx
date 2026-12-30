import { ScrollableTable } from "@/components/common/ScrollableTable";
import { WcaLoadError } from "@/features/wca/components/WcaLoadError";
import { formatNumber } from "@/lib/locale";
import { useState } from "react";
import { Link } from "wouter";
import { Button } from "@/components/ui/Button";
import { usePhoneRows } from "../lib/usePhoneRows";
import { Select } from "@/components/ui/Select";
import { SkeletonList } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import { wcaEventName } from "@/lib/wcaEvents";
import { flagEmoji } from "../lib/wcaCalendar";
import { formatWcaRecordValue } from "../lib/wcaRecords";
import { EmptyState } from "@/components/ui/StudioFeedback";

function Rank({ rank }: { rank: number | null }) {
  return rank ? <span className="ml-1 text-xs text-muted">#{formatNumber(rank, "en-US")}</span> : null;
}

export function PsychSheetView({
  competitionId,
  eventIds,
  highlightWcaId,
}: {
  competitionId: string;
  eventIds: readonly string[];
  highlightWcaId?: string | null;
}) {
  const { language, t } = useLanguage();
  const [eventId, setEventId] = useState(eventIds[0] ?? "");
  const trpc = useTRPC();
  const query = useQuery(trpc.wca.psychSheet.queryOptions(
    { id: competitionId, eventId },
    { enabled: Boolean(eventId), staleTime: 10 * 60 * 1000, retry: false }
  ));
  const cap = usePhoneRows(query.data?.rows ?? []);
  if (eventIds.length === 0) return <EmptyState compact title={t("wcax.psych.empty")} />;
  const rows = query.data?.rows ?? [];
  const mine = highlightWcaId ? rows.find(row => row.wcaId === highlightWcaId) : undefined;
  const sortField = query.data?.sortBy === "single" ? "single" : "average";
  const cutLine = rows.length > 10 ? rows[9] : undefined;
  const gapToTop10 =
    mine && cutLine && mine.pos > 10 && mine[sortField].best !== null && cutLine[sortField].best !== null
      ? (mine[sortField].best as number) - (cutLine[sortField].best as number)
      : null;
  return (
    <div className="flex flex-col gap-3">
      <Select
        value={eventId}
        onChange={event => setEventId(event.target.value)}
        aria-label={t("wcax.event")}
        className="w-full sm:w-64"
      >
        {eventIds.map(id => (
          <option key={id} value={id}>
            {wcaEventName(id, language)}
          </option>
        ))}
      </Select>
      {query.isLoading ? <SkeletonList rows={4} label={t("wcax.loading")} /> : null}
      {query.isError && !query.data ? (
        <WcaLoadError error={query.error} onRetry={() => void query.refetch()} />
      ) : null}
      {query.data && rows.length === 0 ? <EmptyState compact title={t("wcax.psych.empty")} /> : null}
      {mine ? (
        <div className="rounded-lg bg-primary-soft px-4 py-3">
          <p className="m-0 text-sm font-semibold text-ink">
            {t("wcax.psych.mine", { pos: mine.pos, total: rows.length })}
          </p>
          {gapToTop10 !== null && gapToTop10 > 0 ? (
            <p className="m-0 mt-0.5 text-xs text-muted">
              {t("wcax.psych.gap", { time: formatWcaRecordValue(eventId, sortField, gapToTop10) })}
            </p>
          ) : mine.pos <= 10 ? (
            <p className="m-0 mt-0.5 text-xs text-muted">{t("wcax.psych.inTop10")}</p>
          ) : null}
        </div>
      ) : null}
      {rows.length > 0 ? (
        <>
          <p className="m-0 text-xs text-muted">
            {t(query.data?.sortBy === "single" ? "wcax.psych.sortSingle" : "wcax.psych.sortAverage", { count: rows.length })}
          </p>
          <ScrollableTable label={t("wcax.section.psych")}>
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="text-xs text-muted">
                  <th scope="col" className="py-1 pr-3 font-semibold">#</th>
                  <th scope="col" className="py-1 pr-3 font-semibold">{t("wcax.col.name")}</th>
                  <th scope="col" className="py-1 pr-3 font-semibold">{t("wcax.col.average")}</th>
                  <th scope="col" className="py-1 font-semibold">{t("wcax.col.best")}</th>
                </tr>
              </thead>
              <tbody>
                {cap.visible.map(row => (
                  <tr
                    key={`${row.pos}-${row.name}`}
                    className={row.wcaId && row.wcaId === highlightWcaId ? "bg-primary-soft" : "odd:bg-surface-2/60"}
                  >
                    <td className="py-1 pr-3 tabular-nums text-muted">{row.pos}</td>
                    <td className="py-1 pr-3">
                      {row.wcaId ? (
                        <Link href={`/wca/persons/${row.wcaId}`} className="text-ink hover:text-primary hover:underline">
                          {row.name}
                        </Link>
                      ) : (
                        row.name
                      )}{" "}
                      <span className="text-xs text-muted">{flagEmoji(row.countryIso2)}</span>
                    </td>
                    <td className="py-1 pr-3 tabular-nums">
                      {formatWcaRecordValue(eventId, "average", row.average.best)}
                      <Rank rank={row.average.rank} />
                    </td>
                    <td className="py-1 tabular-nums">
                      {formatWcaRecordValue(eventId, "single", row.single.best)}
                      <Rank rank={row.single.rank} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {cap.hidden > 0 ? (
              <Button type="button" variant="soft" size="sm" className="mt-3 w-full" onClick={cap.showAll}>
                {t("wcax.showMoreRows", { count: cap.hidden })}
              </Button>
            ) : null}
          </ScrollableTable>
        </>
      ) : null}
    </div>
  );
}
