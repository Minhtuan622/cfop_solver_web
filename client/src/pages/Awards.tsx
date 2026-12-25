import { useQuery } from "@tanstack/react-query";
import { useLocation, useSearch } from "wouter";
import { Button } from "@/components/ui/Button";
import { EmptyState, PageHeader, StatusFeedback, pageContainerClass } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { HallOfFame, SiteAwards, VoteAwards, awardDaysLeft, awardMonthLabel } from "@/features/awards";
import { errorMessage } from "@/lib/apiError";
import { useTRPC } from "@/lib/trpc";

const TABS = ["web", "vote", "hall"] as const;
type Tab = (typeof TABS)[number];

/** Cubing Awards: giải tháng do web trao và do cộng đồng bình chọn. */
export default function Awards() {
  const { language, t } = useLanguage();
  const trpc = useTRPC();
  const [, setLocation] = useLocation();
  const asked = new URLSearchParams(useSearch()).get("tab") as Tab | null;
  const tab: Tab = asked && TABS.includes(asked) ? asked : "web";
  const current = useQuery(trpc.awards.current.queryOptions(undefined, { staleTime: 30_000 }));
  const season = current.data
    ? t("awards.season", { month: awardMonthLabel(current.data.month, language), days: awardDaysLeft(current.data.endsAt) })
    : undefined;

  return (
    <div className={pageContainerClass("wide", "flex flex-col gap-4 sm:gap-6")}>
      <PageHeader title={t("awards.title")} description={season} mobileDescription className="mb-0 sm:mb-0 max-sm:mb-0" />
      <div role="group" aria-label={t("awards.tabs.label")} className="flex flex-wrap justify-center gap-2">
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
      {tab === "hall" ? (
        <HallOfFame />
      ) : current.isError ? (
        <StatusFeedback tone="danger" onRetry={() => void current.refetch()}>{errorMessage(current.error, t)}</StatusFeedback>
      ) : !current.data ? (
        <EmptyState flat title={t("community.loading")} />
      ) : tab === "web" ? (
        <SiteAwards awards={current.data.data} />
      ) : (
        <VoteAwards awards={current.data.votes} canVote={current.data.canVote} />
      )}
    </div>
  );
}
