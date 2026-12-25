import { useQuery } from "@tanstack/react-query";
import type { AwardCategory } from "@shared/awards";
import { Trophy } from "@/components/ui/Icon";
import { EmptyState, StatusFeedback } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import { useTRPC } from "@/lib/trpc";
import { awardMonthLabel, awardValueLabel } from "../lib/awardFormat";
import { AwardPerson } from "./AwardPerson";

/** Người nhận giải của các mùa đã kết thúc. */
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
        <section key={season.month} aria-labelledby={`hall-${season.month}`} className="rounded-card bg-surface p-5">
          <h2 id={`hall-${season.month}`} className="m-0 mb-3 text-base font-semibold tracking-tight text-ink first-letter:uppercase">
            {awardMonthLabel(season.month, language)}
          </h2>
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {season.winners.map(winner => (
              <AwardPerson
                key={`${winner.category}-${winner.accountId}`}
                person={winner}
                detail={`${t(`awards.${winner.category}`)} · ${awardValueLabel(winner.category as AwardCategory, winner.value, t)}`}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
