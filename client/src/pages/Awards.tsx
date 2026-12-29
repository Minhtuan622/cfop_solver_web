import { useQuery } from "@tanstack/react-query";
import { useLocation, useSearch } from "wouter";
import { Button } from "@/components/ui/Button";
import { EmptyState, PageHeader, StatusFeedback, pageContainerClass } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { HallOfFame, SiteAwards, VoteAwards, WcaAwards, awardDaysLeft } from "@/features/awards";
import { errorMessage } from "@/lib/apiError";
import { useTRPC } from "@/lib/trpc";

const TABS = ["web", "wca", "vote", "hall"] as const;
type Tab = (typeof TABS)[number];

/** Cubing Awards: giải cuối năm do web trao, theo kết quả WCA và do cộng đồng bầu. */
export default function Awards() {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const [, setLocation] = useLocation();
  const asked = new URLSearchParams(useSearch()).get("tab") as Tab | null;
  const tab: Tab = asked && TABS.includes(asked) ? asked : "web";
  const current = useQuery(trpc.awards.current.queryOptions(undefined, { staleTime: 30_000 }));
  const account = useQuery(trpc.cfopAccount.me.queryOptions(undefined, { staleTime: 30_000, retry: false }));
  const season = !current.data
    ? undefined
    : current.data.canVote === "notOpen"
      ? t("awards.season.upcoming", { year: current.data.year, next: current.data.year + 1 })
      : t("awards.season.voting", { year: current.data.year, days: awardDaysLeft(current.data.closesAt) });

  return (
    <div className={pageContainerClass("wide", "flex flex-col gap-4 sm:gap-6")}>
      <PageHeader title={t("awards.title")} description={season} mobileDescription className="mb-0 sm:mb-0 max-sm:mb-0" />
      <div role="group" aria-label={t("awards.tabs.label")} className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:justify-center">
        {TABS.map(id => (
          <Button
            key={id}
            type="button"
            variant={tab === id ? "selected" : "soft"}
            aria-pressed={tab === id}
            onClick={() => setLocation(id === "web" ? "/awards" : `/awards?tab=${id}`, { replace: true })}
          >
            {t(`awards.tabs.${id}`)}
          </Button>
        ))}
      </div>
      {tab === "wca" ? (
        <WcaAwards />
      ) : tab === "hall" ? (
        <HallOfFame />
      ) : current.isError ? (
        <StatusFeedback tone="danger" onRetry={() => void current.refetch()}>{errorMessage(current.error, t)}</StatusFeedback>
      ) : !current.data ? (
        <EmptyState flat title={t("community.loading")} />
      ) : tab === "web" ? (
        <SiteAwards awards={current.data.data} />
      ) : (
        <VoteAwards awards={current.data.votes} canVote={current.data.canVote} isAdmin={Boolean(account.data?.isAdmin)} closesAt={current.data.closesAt} />
      )}
    </div>
  );
}
