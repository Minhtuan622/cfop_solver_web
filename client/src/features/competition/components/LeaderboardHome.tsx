import { PageHeader, pageContainerClass } from "@/components/ui/StudioUI";
import { useMemo, useState } from "react";
import { Link } from "wouter";
import { ChevronDown } from "@/components/ui/Icon";
import { CompetitionTabs } from "@/components/common/CompetitionTabs";
import {
  RefreshIndicator,
  SectionCard,
  SkeletonList,
  SkeletonTable,
  StatusFeedback,
} from "@/components/ui/StudioUI";
import { buttonClass } from "@/components/ui/Button";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import { type TimerEventId } from "@/lib/timerEvents";
import { useLanguage } from "@/contexts/LanguageContext";
import { requestSignIn } from "@/lib/signInRequest";
import { competitionEventLabel } from "../lib/competitionPresentation";
import { formatDate } from "../lib/leaderboardFormat";
import {
  CompetitionLeaderboardFilters,
  type CompetitionPeriod,
} from "./CompetitionLeaderboardFilters";
import { LeaderboardTable } from "./LeaderboardTable";

export function LeaderboardHome() {
  const { language, t } = useLanguage();
  const [period, setPeriod] = useState<CompetitionPeriod>("week");
  const [eventId, setEventId] = useState<TimerEventId | "all">("all");
  const input = useMemo(
    () => ({ period, eventId: eventId === "all" ? null : eventId }),
    [period, eventId]
  );
  const trpc = useTRPC();
  const leaderboardQuery = useQuery(trpc.competition.leaderboard.queryOptions(input, {
    retry: false,
  }));
  const accountQuery = useQuery(trpc.cfopAccount.me.queryOptions(undefined, {
    retry: false,
    staleTime: 30_000,
  }));
  const account = accountQuery.data;
  const historyQuery = useQuery(trpc.competition.history.queryOptions(undefined, {
    enabled: Boolean(account),
    retry: false,
  }));
  const players = leaderboardQuery.data?.players ?? [];
  const mine = account ? players.find(player => player.accountId === account.id) : undefined;
  return (
    <div className={pageContainerClass("wide")}>
      <CompetitionTabs active="rankings" />
      <PageHeader
        quiet
        className="mt-6"
        title={t("competition.leaderboard.title")}
        description={t("competition.leaderboard.lead")}
        actions={
          <Link href="/rooms" className={`${buttonClass("primary", "md")} max-sm:hidden`}>
            {t("competition.leaderboard.cta")}
          </Link>
        }
      />
      {account && !leaderboardQuery.isLoading && !leaderboardQuery.isError ? (
        mine ? (
          <section
            aria-label={t(period === "week" ? "competition.myRank.week" : "competition.myRank.month")}
            className="mx-auto mt-3 flex w-full max-w-3xl items-center gap-4 rounded-card bg-primary-soft px-4 py-3 sm:mt-4 sm:px-5 sm:py-4"
          >
            <span className="grid size-12 shrink-0 place-items-center rounded-full bg-primary text-lg font-bold text-on-primary">
              {mine.rank}
            </span>
            <div className="min-w-0">
              <p className="mb-0 text-xs text-muted">
                {t(period === "week" ? "competition.myRank.week" : "competition.myRank.month")}
              </p>
              <p className="mb-0 text-xl font-semibold tabular-nums text-ink">
                {t("competition.filter.points", { points: mine.points })}
              </p>
            </div>
          </section>
        ) : (
          <p className="mx-auto mb-0 mt-4 max-w-3xl text-center text-sm text-muted">{t("competition.myRank.none")}</p>
        )
      ) : null}
      <div className="mt-3 grid gap-6 sm:mt-8 sm:gap-8 lg:grid-cols-12 lg:items-start">
        <section className="rounded-card bg-surface p-4 sm:p-6 lg:col-span-8">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <CompetitionLeaderboardFilters
              period={period}
              onPeriodChange={setPeriod}
              eventId={eventId}
              onEventChange={setEventId}
              idPrefix="page-leaderboard"
            />
            <span className="text-xs text-muted max-sm:hidden">
              {leaderboardQuery.isFetching && leaderboardQuery.data ? (
                <RefreshIndicator label={t("competition.refreshing")} />
              ) : leaderboardQuery.data ? (
                t("competition.period", {
                  start: formatDate(leaderboardQuery.data.startAt, language),
                  end: formatDate(leaderboardQuery.data.endAt, language),
                })
              ) : null}
            </span>
          </div>
          {leaderboardQuery.isLoading ? (
            <SkeletonTable rows={6} columns={5} label={t("competition.loading")} />
          ) : leaderboardQuery.isError ? (
            <StatusFeedback tone="danger" title={t("competition.loadFailedTitle")} onRetry={() => void leaderboardQuery.refetch()}>
              {t("competition.loadFailedDetail")}
            </StatusFeedback>
          ) : players.length ? (
            <LeaderboardTable players={players} myAccountId={account?.id} />
          ) : (
            <StatusFeedback
              tone="plain"
              title={t("competition.emptyTitle")}
              action={
                <Link href="/rooms" className={buttonClass("primary", "sm")}>
                  {t("competition.leaderboard.cta")}
                </Link>
              }
            >
              {t("competition.emptyDetail")}
            </StatusFeedback>
          )}
        </section>
        <div className="grid items-start gap-4 md:grid-cols-2 lg:col-span-4 lg:grid-cols-1">
          <SectionCard
            title={t("competition.myHistory.title")}
            description={undefined}
          >
            {accountQuery.isLoading ? (
              <SkeletonList
                rows={3}
                label={t("competition.myHistory.loading")}
              />
            ) : !account ? (
              <StatusFeedback
                tone="plain"
                title={t("competition.myHistory.signInTitle")}
                action={
                  <button
                    type="button"
                    onClick={requestSignIn}
                    className={buttonClass("primary", "sm")}
                  >
                    {t("account.signIn")}
                  </button>
                }
              >
                {t("competition.myHistory.signInDetail")}
              </StatusFeedback>
            ) : historyQuery.isLoading ? (
              <SkeletonList
                rows={3}
                label={t("competition.myHistory.loading")}
              />
            ) : historyQuery.isError ? (
              <StatusFeedback
                tone="danger"
                title={t("competition.myHistory.failedTitle")}
                onRetry={() => void historyQuery.refetch()}
              >
                {t("competition.myHistory.failedDetail")}
              </StatusFeedback>
            ) : historyQuery.data?.length ? (
              <div className="overflow-hidden rounded-panel bg-surface">
                {historyQuery.data.slice(0, 4).map(entry => (
                  <Link
                    key={entry.room.id}
                    href={`/competition/player/${account.id}`}
                    className="block px-4 py-3 text-sm transition-colors hover:bg-surface-2"
                  >
                    <span className="font-semibold block truncate">
                      {entry.room.name}
                    </span>
                    <span className="text-sm text-muted">
                      {competitionEventLabel(entry.room.eventId, language)} ·{" "}
                      {entry.myRank
                        ? t("competition.player.rankOnly", {
                            rank: entry.myRank,
                          })
                        : t("competition.player.unranked")}{" "}
                      · {formatDate(entry.room.updatedAt, language)}
                    </span>
                  </Link>
                ))}
              </div>
            ) : (
              <StatusFeedback
                tone="plain"
                title={t("competition.myHistory.emptyTitle")}
              >
                {t("competition.myHistory.emptyDetail")}
              </StatusFeedback>
            )}
            {account ? (
              <Link
                href={`/competition/player/${account.id}`}
                className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold leading-none transition focus-visible:ring-4 focus-visible:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-50 bg-surface text-ink hover:bg-surface-2 px-3 py-1.5 text-xs mt-4"
              >
                {t("competition.myHistory.detail")}
              </Link>
            ) : null}
          </SectionCard>
          <details className="group rounded-card bg-surface">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 text-base font-semibold tracking-tight">
              {t("competition.scoring.title")}
              <ChevronDown aria-hidden="true" className="text-base text-muted transition-transform group-open:rotate-180" />
            </summary>
            <div className="px-5 pb-5">
              <p className="text-sm mb-2">{t("competition.scoring.intro")}</p>
              <p className="text-sm text-muted mb-2">{t("competition.scoring.rank")}</p>
              <p className="text-sm text-muted mb-2">{t("competition.scoring.table")}</p>
              <p className="text-sm text-muted mb-0">{t("competition.scoring.free")}</p>
            </div>
          </details>
        </div>
      </div>
    </div>
  );
}
