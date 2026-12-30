import { PageHeader, pageContainerClass } from "@/components/ui/StudioUI";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { ChevronDown } from "@/components/ui/Icon";
import {
  RefreshIndicator,
  SectionCard,
  SkeletonList,
  SkeletonTable,
  StatusFeedback,
} from "@/components/ui/StudioUI";
import { Button, buttonClass } from "@/components/ui/Button";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import { isTimerEventId, type TimerEventId } from "@/lib/timerEvents";
import { useLanguage } from "@/contexts/LanguageContext";
import { requestSignIn } from "@/lib/signInRequest";
import { competitionEventLabel } from "../lib/competitionPresentation";
import { formatDate } from "../lib/leaderboardFormat";
import {
  CompetitionLeaderboardFilters,
  type CompetitionPeriod,
} from "./CompetitionLeaderboardFilters";
import { LeaderboardTable } from "./LeaderboardTable";
import { EmptyState, OfflineNotice } from "@/components/ui/StudioFeedback";

/**
 * Kỳ, nội dung và người vừa mở được ghi vào chính mục lịch sử này: bấm Quay lại thì thấy đúng chỗ cũ,
 * còn mở trang mới từ menu thì về mặc định.
 */
type BoardView = { period?: CompetitionPeriod; eventId?: TimerEventId | "all"; player?: number };

function readBoardView(): BoardView {
  const view = (window.history.state as { cfopBoard?: BoardView } | null)?.cfopBoard ?? {};
  return {
    period: view.period === "month" ? "month" : "week",
    eventId: view.eventId && isTimerEventId(view.eventId) ? view.eventId : "all",
    player: typeof view.player === "number" ? view.player : undefined,
  };
}

function writeBoardView(view: BoardView) {
  window.history.replaceState({ ...(window.history.state as object | null), cfopBoard: view }, "");
}

export function LeaderboardHome() {
  const { language, t } = useLanguage();
  const [initial] = useState(readBoardView);
  const [period, setPeriod] = useState<CompetitionPeriod>(initial.period ?? "week");
  const [eventId, setEventId] = useState<TimerEventId | "all">(initial.eventId ?? "all");
  useEffect(() => writeBoardView({ ...readBoardView(), period, eventId }), [period, eventId]);
  const boardRef = useRef<HTMLElement>(null);
  const returnTo = useRef(initial.player);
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
  // Quay lại từ hồ sơ: đưa focus (và cuộn) về đúng dòng đã mở.
  useEffect(() => {
    if (!returnTo.current || !players.length) return;
    boardRef.current?.querySelector<HTMLAnchorElement>(`a[href="/competition/player/${returnTo.current}"]`)?.focus();
    returnTo.current = undefined;
    writeBoardView({ period, eventId });
  }, [players.length, period, eventId]);
  // Người đứng ngoài 50 dòng đầu vẫn được máy chủ trả dòng của mình.
  const mine = account ? players.find(player => player.accountId === account.id) ?? leaderboardQuery.data?.mine ?? undefined : undefined;
  return (
    <div className={pageContainerClass("wide")}>
      <PageHeader
        quiet
        title={t("competition.leaderboard.title")}
        description={t("competition.leaderboard.lead")}
      />
      <div className="mt-3 grid grid-cols-1 gap-6 sm:mt-8 sm:gap-8 lg:grid-cols-12 lg:items-start">
        <section ref={boardRef} className="rounded-card bg-surface p-4 sm:p-6 lg:col-span-8">
          {account && players.length && !leaderboardQuery.isLoading && !leaderboardQuery.isError ? (
            mine ? (
              <section
                aria-label={t(period === "week" ? "competition.myRank.week" : "competition.myRank.month")}
                className="mb-4 flex items-center gap-3 rounded-panel bg-primary-soft px-4 py-3"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary text-base font-bold text-on-primary">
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
              <EmptyState compact title={t("competition.myRank.none")} />
            )
          ) : null}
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
          ) : leaderboardQuery.isPaused && !leaderboardQuery.data ? (
            <OfflineNotice />
          ) : leaderboardQuery.isError ? (
            <StatusFeedback tone="danger" title={t("competition.loadFailedTitle")} onRetry={() => void leaderboardQuery.refetch()}>
              {t("competition.loadFailedDetail")}
            </StatusFeedback>
          ) : players.length ? (
            <LeaderboardTable players={players} myAccountId={account?.id} onOpenPlayer={player => writeBoardView({ period, eventId, player })} />
          ) : (
            <EmptyState
              compact
              title={t("competition.emptyTitle")}
              description={t("competition.emptyDetail")}
              action={period === "week" || eventId !== "all" ? (
                <div className="mt-2 flex flex-wrap justify-center gap-2">
                  {period === "week" ? (
                    <Button type="button" variant="soft" size="sm" className="coarse:min-h-11" onClick={() => setPeriod("month")}>
                      {t("competition.empty.viewMonth")}
                    </Button>
                  ) : null}
                  {eventId !== "all" ? (
                    <Button type="button" variant="secondary" size="sm" className="coarse:min-h-11" onClick={() => setEventId("all")}>
                      {t("competition.empty.clearEvent")}
                    </Button>
                  ) : null}
                </div>
              ) : undefined}
            />
          )}
        </section>
        <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-2 lg:col-span-4 lg:grid-cols-1">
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
                {t("competition.myHistory.signInTitle")}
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
              <div className="-mx-3 overflow-hidden rounded-panel">
                {historyQuery.data.slice(0, 4).map(entry => (
                  <Link
                    key={entry.room.id}
                    href={`/competition/player/${account.id}?room=${entry.room.id}`}
                    className="block rounded-panel px-3 py-2.5 text-sm transition-colors hover:bg-surface-2"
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
              <EmptyState compact title={t("competition.myHistory.emptyTitle")} description={t("competition.myHistory.emptyDetail")} />
            )}
            {account && historyQuery.data?.length ? (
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
