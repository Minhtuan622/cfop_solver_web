import { useQuery } from "@tanstack/react-query";
import { Trophy } from "@/components/ui/Icon";
import { EmptyState, StatusFeedback } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import { useTRPC } from "@/lib/trpc";
import { awardName, awardValueLabel } from "../lib/awardFormat";
import { AwardPerson } from "./AwardPerson";

/** Người và đề cử nhận giải của các mùa đã kết thúc. */
export function HallOfFame() {
  const { language, t } = useLanguage();
  const trpc = useTRPC();
  const hall = useQuery(trpc.awards.hall.queryOptions(undefined, { staleTime: 5 * 60_000 }));

  if (hall.isError) return <StatusFeedback tone="danger" onRetry={() => void hall.refetch()}>{errorMessage(hall.error, t)}</StatusFeedback>;
  if (hall.isPending) return <EmptyState flat title={t("community.loading")} />;
  if (hall.data.length === 0) return <EmptyState icon={<Trophy />} title={t("awards.hall.empty")} description={t("awards.hall.emptyDetail")} />;

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      {hall.data.map(season => (
        <section key={season.year} aria-labelledby={`hall-${season.year}`} className="rounded-card bg-surface p-5">
          <h2 id={`hall-${season.year}`} className="m-0 mb-3 text-base font-semibold tracking-tight text-ink">
            {t("awards.hall.year", { year: season.year })}
          </h2>
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {season.winners.map(winner => {
              const detail = `${awardName(winner.category, t, language)} · ${awardValueLabel(winner.category, winner.value, t)}`;
              return winner.accountId !== null && winner.displayName !== null ? (
                <AwardPerson
                  key={winner.id}
                  person={{ accountId: winner.accountId, displayName: winner.displayName, avatarUrl: winner.avatarUrl }}
                  detail={detail}
                />
              ) : (
                <li key={winner.id} className="flex items-center gap-3">
                  <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
                    <Trophy />
                  </span>
                  <span className="min-w-0">
                    <span className="block break-words text-sm font-semibold text-ink">{winner.name}</span>
                    <span className="block text-xs text-muted">{detail}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
