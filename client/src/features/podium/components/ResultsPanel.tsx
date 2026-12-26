import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { pickPoints, type PodiumPerson, type PodiumPlace } from "@shared/podium";
import { Select } from "@/components/ui/Select";
import { RankMark } from "@/components/ui/RankMark";
import { EmptyState, SkeletonList, StatusFeedback } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import { useTRPC } from "@/lib/trpc";
import { wcaEventName } from "@/lib/wcaEvents";

function EventResult({ eventId, podium, mine }: { eventId: string; podium: PodiumPlace[] | null; mine: { picks: PodiumPerson[]; points: number | null } | null }) {
  const { language, t } = useLanguage();
  return (
    <section className="flex flex-col gap-3 rounded-card bg-surface p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="m-0 text-base font-semibold text-ink">{wcaEventName(eventId, language)}</h3>
        {mine?.points !== null && mine?.points !== undefined ? (
          <span className="rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary">{t("podium.points", { points: mine.points })}</span>
        ) : null}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="min-w-0">
          <p className="m-0 mb-1 text-xs font-semibold text-muted">{t("podium.results.actual")}</p>
          {podium ? (
            <ol className="m-0 flex list-none flex-col gap-1 p-0">
              {podium.map(place => (
                <li key={`${place.position}-${place.name}`} className="flex items-center gap-2 text-sm text-ink">
                  <RankMark rank={place.position} />
                  <span className="min-w-0 truncate">{place.name}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="m-0 text-sm text-muted">{t("podium.results.waiting")}</p>
          )}
        </div>
        {mine ? (
          <div className="min-w-0">
            <p className="m-0 mb-1 text-xs font-semibold text-muted">{t("podium.results.mine")}</p>
            <ol className="m-0 flex list-none flex-col gap-1 p-0">
              {mine.picks.map((pick, index) => {
                const points = podium ? pickPoints(pick, index, podium) : 0;
                return (
                  <li key={`${index}-${pick.name}`} className="flex items-center gap-2 text-sm text-ink">
                    <RankMark rank={index + 1} />
                    <span className="min-w-0 flex-1 truncate">{pick.name}</span>
                    {points ? <span className="shrink-0 text-xs font-semibold tabular-nums text-success">+{points}</span> : null}
                  </li>
                );
              })}
            </ol>
          </div>
        ) : null}
      </div>
    </section>
  );
}

/** Tab Kết quả: podium thật cạnh dự đoán của mình, từng giải đã khoá. */
export function ResultsPanel() {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const [picked, setPicked] = useState("");
  const list = useQuery(trpc.podium.competitions.queryOptions(undefined, { staleTime: 5 * 60_000, retry: false }));
  const recent = list.data?.recent ?? [];
  const competitionId = recent.some(item => item.id === picked) ? picked : (recent[0]?.id ?? "");
  const detail = useQuery(trpc.podium.competition.queryOptions({ id: competitionId }, { enabled: Boolean(competitionId), staleTime: 30_000, retry: false }));
  if (list.isLoading) return <SkeletonList rows={4} label={t("community.loading")} />;
  if (list.isError) return <StatusFeedback tone="danger" onRetry={() => void list.refetch()}>{errorMessage(list.error, t)}</StatusFeedback>;
  if (!competitionId) return <EmptyState compact title={t("podium.results.empty")} />;
  const data = detail.data;
  const eventIds = data
    ? [...new Set([...data.mine.map(row => row.eventId), ...data.results.map(row => row.eventId), ...Object.keys(data.counts)])]
    : [];
  return (
    <div className="flex flex-col gap-3">
      <Select value={competitionId} onChange={event => setPicked(event.target.value)} aria-label={t("podium.competition")} className="w-full">
        {recent.map(item => (
          <option key={item.id} value={item.id}>
            {item.name}
          </option>
        ))}
      </Select>
      {detail.isLoading ? <SkeletonList rows={4} label={t("community.loading")} /> : null}
      {detail.isError ? <StatusFeedback tone="danger" onRetry={() => void detail.refetch()}>{errorMessage(detail.error, t)}</StatusFeedback> : null}
      {data && data.mine.length === 0 ? <p className="m-0 text-center text-sm text-muted">{t("podium.results.noGuess")}</p> : null}
      {data
        ? eventIds.map(eventId => (
            <EventResult
              key={eventId}
              eventId={eventId}
              podium={data.results.find(row => row.eventId === eventId)?.podium ?? null}
              mine={data.mine.find(row => row.eventId === eventId) ?? null}
            />
          ))
        : null}
    </div>
  );
}
