import { Link, useRoute } from "wouter";
import { ChevronRight } from "@/components/ui/Icon";
import { buttonClass } from "@/components/ui/Button";
import { PageHeader, SkeletonList, StatusFeedback } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import { CompetitionExplorer } from "@/features/wca/components/CompetitionExplorer";
import { CompetitionDetailSections, CompetitionInfoSections, CompetitionSummary } from "@/features/wca/components/MyCompetitionDetail";

export default function WcaCompetitionPage() {
  const { t } = useLanguage();
  const [, params] = useRoute("/wca/competitions/:id");
  const id = params?.id ?? "";
  const trpc = useTRPC();
  const query = useQuery(trpc.wca.competitionInfo.queryOptions({ id }, { enabled: Boolean(id), staleTime: 5 * 60 * 1000, retry: false }));
  const info = query.data;
  const today = new Date().toISOString().slice(0, 10);
  const started = info ? info.startDate <= today : false;
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-4 sm:px-6 lg:px-8 lg:py-6">
      <PageHeader
        title={info?.name ?? t("wcax.competition.title")}
        description={info ? undefined : t("wcax.competition.description")}
        compactOnMobile
        actions={
          <Link href="/wca" className={buttonClass("secondary", "md")}>
            {t("wcax.backToWca")}
          </Link>
        }
      />
      {query.isLoading ? <SkeletonList rows={4} label={t("wcax.loading")} /> : null}
      {query.isError ? (
        <StatusFeedback tone="danger" title={t("wcax.failed")}>
          {errorMessage(query.error, t)}
        </StatusFeedback>
      ) : null}
      {info ? (
        <div className="flex flex-col gap-5">
          <div className="max-sm:hidden">
            <CompetitionInfoSections info={info} />
          </div>
          <div className="sm:hidden">
            <CompetitionSummary info={info} />
            <Link
              href={`/wca/competitions/${info.id}/details`}
              className={`${buttonClass("soft", "md")} mt-4 w-full justify-between`}
            >
              {t("wcax.viewDetails")}
              <ChevronRight aria-hidden="true" className="text-base" />
            </Link>
          </div>
          <CompetitionExplorer
            competitionId={info.id}
            eventIds={info.eventIds}
            initial={started ? "results" : "psych"}
          />
        </div>
      ) : null}
    </div>
  );
}
