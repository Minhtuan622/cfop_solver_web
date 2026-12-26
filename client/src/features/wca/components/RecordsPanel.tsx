import { useMemo, useState } from "react";
import { EmptyState, RefreshIndicator, SkeletonList, StatusFeedback } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import { competitiveEntries, readStoredSessions } from "@/lib/solveSessions";
import { readSolveHistory } from "@/lib/solveHistory";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import { wcaEventName } from "@/lib/wcaEvents";
import { foldText } from "../lib/textSearch";
import { ownBest, recordsForRegion, type OwnBest, type Region } from "../lib/recordsView";
import { RecordsTable } from "./RecordsTable";

/** "world", a continent id ("_Asia") or a country ISO2 code. */
export function regionFromScope(scope: string, countries: ReadonlyArray<{ name: string; iso2: string | null }>): Region {
  if (scope.startsWith("_")) return { kind: "continent", id: scope };
  if (scope === "world") return { kind: "world" };
  const country = countries.find(item => item.iso2 === scope);
  return country ? { kind: "country", name: country.name } : { kind: "world" };
}

/** Current WCA records of one region, every event or one, filtered by event name. */
export function RecordsPanel({ scope = "world", eventId = "", query = "" }: { scope?: string; eventId?: string; query?: string }) {
  const { language, t } = useLanguage();
  const [history] = useState(() => competitiveEntries(readSolveHistory(), readStoredSessions()));
  const trpc = useTRPC();
  const recordsQuery = useQuery(trpc.wca.records.queryOptions(undefined, { staleTime: 60 * 60 * 1000, retry: 1 }));
  const data = recordsQuery.data;
  const region = data ? regionFromScope(scope, data.countries) : ({ kind: "world" } as Region);
  const needle = foldText(query);
  const rows = (data ? recordsForRegion(data, region) : []).filter(
    row => (!eventId || row.eventId === eventId) && (!needle || foldText(`${wcaEventName(row.eventId, language)} ${row.eventId}`).includes(needle))
  );
  const ownBests = useMemo(() => {
    const result: Record<string, OwnBest | null> = {};
    for (const row of data?.world ?? []) result[row.eventId] = ownBest(history, row.eventId);
    return result;
  }, [data, history]);
  const hasOwn = rows.some(row => ownBests[row.eventId]);

  if (recordsQuery.isLoading) return <SkeletonList rows={6} label={t("records.loading")} />;
  if (recordsQuery.isError)
    return (
      <StatusFeedback tone="danger" title={t("records.loadFailed")} onRetry={() => void recordsQuery.refetch()}>
        {errorMessage(recordsQuery.error, t)}
      </StatusFeedback>
    );
  if (!data) return null;
  if (rows.length === 0) return <EmptyState title={needle ? t("wcax.filter.noMatch", { query: query.trim() }) : t("records.empty")} />;
  return (
    <div className="flex flex-col gap-3">
      {recordsQuery.isFetching ? <RefreshIndicator label={t("wca.refreshing")} /> : null}
      {hasOwn ? <p className="m-0 px-1 text-xs text-muted">{t("records.ownHint")}</p> : null}
      <RecordsTable rows={rows} world={data.world} isWorld={region.kind === "world"} ownBests={ownBests} scope={scope} />
    </div>
  );
}
