import { WcaLoadError } from "@/features/wca/components/WcaLoadError";
import { SkeletonList } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import { RoundsTable } from "./MyCompetitionDetail";
import { EmptyState } from "@/components/ui/StudioFeedback";

// Cutoff, time limit and advancement rule of every round, from the public WCIF.
export function RoundsView({ competitionId }: { competitionId: string }) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const query = useQuery(trpc.wca.competitionRounds.queryOptions({ id: competitionId }, { staleTime: 10 * 60 * 1000, retry: false }));
  if (query.isLoading) return <SkeletonList rows={4} label={t("wcax.loading")} />;
  if (query.isError)
    return (
      <WcaLoadError error={query.error} onRetry={() => void query.refetch()} />
    );
  if (!query.data || query.data.length === 0) return <EmptyState compact title={t("wcax.rounds.empty")} />;
  return (
    <div className="flex flex-col gap-3">
      <p className="m-0 text-xs text-muted">{t("wcax.rounds.note")}</p>
      <RoundsTable rounds={query.data} />
    </div>
  );
}
