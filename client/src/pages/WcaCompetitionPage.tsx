import { useMemo } from "react";
import { Link, useRoute } from "wouter";
import { ArrowLeft } from "@/components/ui/Icon";
import { SkeletonList, StatusFeedback, pageContainerClass } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import { CompetitionExplorer } from "@/features/wca/components/CompetitionExplorer";
import { CompetitionHero } from "@/features/wca/components/CompetitionHero";
import { Counts, Links, Policies, Results, Team } from "@/features/wca/components/MyCompetitionDetail";

const card = "rounded-[2rem] bg-surface p-5 sm:p-7";

/** Trang chi tiết một giải WCA: đầu trang, tab Thông tin / Kết quả / Lịch…, và cột phụ (ban tổ chức, liên kết). */
export default function WcaCompetitionPage() {
  const { t } = useLanguage();
  const [, params] = useRoute("/wca/competitions/:id");
  const id = params?.id ?? "";
  const trpc = useTRPC();
  const query = useQuery(trpc.wca.competitionInfo.queryOptions({ id }, { enabled: Boolean(id), staleTime: 5 * 60 * 1000, retry: false }));
  const profile = useQuery(trpc.cfopAccount.wca.profile.queryOptions(undefined, { staleTime: 10 * 60 * 1000, retry: false }));
  const linked = Boolean(profile.data?.wcaId);
  const mineQuery = useQuery(
    trpc.cfopAccount.wca.competitionDetail.queryOptions({ id }, { enabled: Boolean(id) && linked, staleTime: 5 * 60 * 1000, retry: false })
  );
  const info = query.data;
  const mineDetail = mineQuery.data ?? null;
  const mine = useMemo(
    () => (mineDetail ? new Set([...(mineDetail.registeredEventIds ?? []), ...mineDetail.results.map(row => row.eventId)]) : null),
    [mineDetail]
  );
  const today = new Date().toISOString().slice(0, 10);
  const started = info ? info.startDate <= today : false;
  return (
    <div className={pageContainerClass("default", "flex flex-col gap-4 sm:gap-5")}>
      <Link href="/wca" className="inline-flex w-fit items-center gap-1 text-sm font-semibold text-muted hover:text-ink">
        <ArrowLeft aria-hidden="true" className="text-base" />
        {t("wcax.backToWca")}
      </Link>
      {query.isLoading ? <SkeletonList rows={4} label={t("wcax.loading")} /> : null}
      {query.isError ? (
        <StatusFeedback tone="danger" title={t("wcax.failed")}>
          {errorMessage(query.error, t)}
        </StatusFeedback>
      ) : null}
      {info ? (
        <>
          <CompetitionHero info={info} mine={mine} />
          <div className="grid items-start gap-4 sm:gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
            <div className={`${card} min-w-0`}>
              <CompetitionExplorer
                competitionId={info.id}
                eventIds={info.eventIds}
                personal={linked}
                initial={started ? "results" : "info"}
                info={
                  <div className="flex flex-col gap-7">
                    {mineDetail && mineDetail.results.length > 0 ? (
                      <div>
                        <Results detail={mineDetail} />
                      </div>
                    ) : null}
                    <Policies info={info} compact />
                  </div>
                }
              />
            </div>
            <aside className="flex min-w-0 flex-col gap-4 sm:gap-5 lg:sticky lg:top-20">
              {mineDetail ? (
                <div className={`${card} empty:hidden`}>
                  <Counts detail={mineDetail} />
                </div>
              ) : null}
              <div className={`${card} flex flex-col gap-6`}>
                <Team info={info} />
                <Links info={info} />
              </div>
            </aside>
          </div>
        </>
      ) : null}
    </div>
  );
}
