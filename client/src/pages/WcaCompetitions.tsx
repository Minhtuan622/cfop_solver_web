import { useEffect, useMemo, useState } from "react";
import {
  EmptyState,
  PageHeader,
  RefreshIndicator,
  SkeletonList,
  StatusFeedback, pageContainerClass } from "@/components/ui/StudioUI";
import { Calendar3, Trophy } from "@/components/ui/Icon";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import { errorMessage } from "@/lib/apiError";
import { useLanguage } from "@/contexts/LanguageContext";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { Button } from "@/components/ui/Button";
import { PillTabs } from "@/components/ui/DesignSystem";
import {
  CommunityPanel,
  RankingsPanel,
  WcaCalendarFilters,
  WcaCompetitionList,
  WcaCompetitionRow,
  groupByMonth,
  matchesQuery,
  toIsoDate,
} from "@/features/wca";
import { hasEndedAt, isRunningAt, ongoingQueryWindow, recentPastCompetitions, recentPastQueryWindow } from "@shared/wcaOngoing";

const TABS = ["calendar", "rankings", "community"] as const;
type Tab = (typeof TABS)[number];
const DEFAULT_COUNTRY = "VN";
/** Old tabs folded into the three that are left, so saved links and alerts keep working. */
const LEGACY_TABS: Record<string, Tab> = { live: "calendar", nearby: "calendar", mine: "calendar", records: "rankings", people: "rankings" };

export function tabFromSearch(search: string): Tab {
  const requested = new URLSearchParams(search).get("tab") ?? "";
  return TABS.find(id => id === requested) ?? LEGACY_TABS[requested] ?? "calendar";
}

export default function WcaCompetitions() {
  const { language, t } = useLanguage();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [countryIso2, setCountryIso2] = useState(DEFAULT_COUNTRY);
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<Tab>(() => tabFromSearch(window.location.search));
  const chooseTab = (next: Tab) => {
    setTab(next);
    const url = new URL(window.location.href);
    if (next === "calendar") url.searchParams.delete("tab");
    else url.searchParams.set("tab", next);
    window.history.replaceState(window.history.state, "", url);
  };

  const phone = useMediaQuery("(max-width: 639px), (orientation: landscape) and (max-height: 540px) and (pointer: coarse)");
  const PAGE_SIZE = 24;
  const PHONE_STEP = 8;
  const [page, setPage] = useState(1);
  const [phoneLimit, setPhoneLimit] = useState(PHONE_STEP);

  const trpc = useTRPC();
  const countriesQuery = useQuery(trpc.wca.countries.queryOptions(undefined, {
    staleTime: 24 * 60 * 60 * 1000,
    retry: 1,
  }));
  const calendarInput = useMemo(() => {
    const startMonth = month === 0 ? 1 : month;
    const endMonth = month === 0 ? 12 : month;
    const lastDay = new Date(year, endMonth, 0).getDate();
    return {
      start: `${year}-${String(startMonth).padStart(2, "0")}-01`,
      end: `${year}-${String(endMonth).padStart(2, "0")}-${String(
        lastDay
      ).padStart(2, "0")}`,
      countryIso2: countryIso2 || null,
    };
  }, [year, month, countryIso2]);
  const competitionsQuery = useQuery(trpc.wca.competitions.queryOptions(calendarInput, {
    staleTime: 5 * 60 * 1000,
    retry: 1,
  }));

  const today = toIsoDate(now);
  const ongoingQuery = useQuery(trpc.wca.competitions.queryOptions(
    { ...ongoingQueryWindow(today), countryIso2: countryIso2 || null },
    { staleTime: 5 * 60 * 1000, refetchInterval: 5 * 60 * 1000, retry: 1 }
  ));
  const ongoingAll = useMemo(
    () =>
      (ongoingQuery.data ?? []).filter(
        competition =>
          competition.status === "approved" && isRunningAt(competition, new Date(), today)
      ),
    // Tính lại khi có dữ liệu mới (5 phút một lần) hoặc sang ngày mới.
    [ongoingQuery.data, today]
  );
  const ongoing = useMemo(() => ongoingAll.filter(competition => matchesQuery(competition, query)), [ongoingAll, query]);
  const ongoingIds = useMemo(() => new Set(ongoingAll.map(competition => competition.id)), [ongoingAll]);

  // Khoảng đã chọn nằm hẳn trong quá khứ thì liệt kê các giải đã xong; còn khoảng có
  // hôm nay trở đi thì bỏ giải đã kết thúc, kẻo giải hôm qua vẫn nằm trong "sắp diễn ra".
  const pastPeriod = calendarInput.end < today;
  const competitions = useMemo(() => {
    const checkedAt = new Date();
    return competitionsQuery.data?.filter(
      competition =>
        !ongoingIds.has(competition.id) && (pastPeriod || !hasEndedAt(competition, checkedAt, today))
    );
  }, [competitionsQuery.data, ongoingIds, pastPeriod, today]);
  const visible = useMemo(
    () => (competitions ?? []).filter(competition => matchesQuery(competition, query)),
    [competitions, query]
  );
  // Giải đã kết thúc gần đây: khoảng đã chọn còn tới hôm nay trở đi thì giải xong bị ẩn khỏi lịch,
  // nên liệt kê riêng ở dưới. Khoảng đã chọn nằm hẳn trong quá khứ thì lịch đã là danh sách giải xong.
  const PAST_STEP = phone ? 4 : 6;
  const [pastLimit, setPastLimit] = useState(PAST_STEP);
  const pastInput = useMemo(
    () => ({ ...recentPastQueryWindow(today, Boolean(countryIso2)), countryIso2: countryIso2 || null }),
    [today, countryIso2]
  );
  const showRecentPast = tab === "calendar" && !pastPeriod;
  const pastQuery = useQuery(trpc.wca.competitions.queryOptions(pastInput, {
    staleTime: 30 * 60 * 1000,
    retry: 1,
    enabled: showRecentPast,
  }));
  const recentPast = useMemo(
    () => recentPastCompetitions(pastQuery.data ?? [], new Date(), today).filter(competition => matchesQuery(competition, query)),
    [pastQuery.data, today, query]
  );
  useEffect(() => {
    setPage(1);
    setPhoneLimit(PHONE_STEP);
    setPastLimit(PAST_STEP);
  }, [year, month, countryIso2, query, PAST_STEP]);
  const totalPages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginatedVisible = phone
    ? visible.slice(0, phoneLimit)
    : visible.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const groups = useMemo(
    () => groupByMonth(paginatedVisible),
    [paginatedVisible]
  );

  const resetFilters = () => {
    const today = new Date();
    setYear(today.getFullYear());
    setMonth(today.getMonth() + 1);
    setCountryIso2(DEFAULT_COUNTRY);
    setQuery("");
  };

  return (
    <div className={pageContainerClass("wide", tab === "rankings" ? "desk:flex desk:h-full desk:flex-col" : undefined)}>
      <PageHeader
        quiet
        title={t("wca.title")}
        description={t("wca.description")}
        compactOnMobile
      />
      <div className="mb-3 flex justify-center sm:mb-6 desk:mb-4 desk:shrink-0">
        {phone ? (
          <PillTabs
            className="w-full"
            fill
            variant="soft"
            label={t("wca.tabs")}
            value={tab}
            onChange={chooseTab}
            options={TABS.map(id => ({ value: id, label: t(`wca.tab.${id}`) }))}
          />
        ) : (
          <div role="tablist" aria-label={t("wca.tabs")} className="flex flex-wrap justify-center gap-2">
            {TABS.map(id => (
              <Button
                key={id}
                type="button"
                role="tab"
                id={`wca-tab-${id}`}
                aria-selected={tab === id}
                aria-controls={`wca-panel-${id}`}
                variant={tab === id ? "selected" : "secondary"}
                size="sm"
                className="shrink-0"
                onClick={() => chooseTab(id)}
              >
                {t(`wca.tab.${id}`)}
              </Button>
            ))}
          </div>
        )}
      </div>
      {tab === "rankings" ? (
        <div role="tabpanel" id="wca-panel-rankings" aria-labelledby="wca-tab-rankings" className="desk:min-h-0 desk:flex-1">
          <RankingsPanel />
        </div>
      ) : tab === "community" ? (
        <div role="tabpanel" id="wca-panel-community" aria-labelledby="wca-tab-community">
          <CommunityPanel />
        </div>
      ) : (
        <div
          role="tabpanel"
          id="wca-panel-calendar"
          aria-labelledby="wca-tab-calendar"
        >
          <WcaCalendarFilters
            year={year}
            month={month}
            countryIso2={countryIso2}
            countries={countriesQuery.data ?? []}
            countriesLoading={countriesQuery.isLoading}
            query={query}
            onYearChange={setYear}
            onMonthChange={setMonth}
            onCountryChange={setCountryIso2}
            onQueryChange={setQuery}
            onReset={resetFilters}
          />

          {ongoing.length > 0 ? (
            <section className="mt-4 sm:mt-6" aria-labelledby="wca-ongoing-title">
              <div className="mb-3 flex items-baseline justify-between gap-4 px-3">
                <h2 id="wca-ongoing-title" className="inline-flex items-center gap-2 text-sm font-semibold tracking-tight text-ink">
                  <span className="relative flex size-2" aria-hidden="true">
                    <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60 motion-reduce:hidden" />
                    <span className="relative inline-flex size-2 rounded-full bg-success" />
                  </span>
                  {t("wca.ongoingTitle")}
                </h2>
                <p className="text-xs tabular-nums text-muted">{t("wca.resultsCount", { count: ongoing.length })}</p>
              </div>
              <ul className="m-0 grid list-none grid-cols-1 gap-2 p-0 md:grid-cols-2 xl:grid-cols-3" aria-labelledby="wca-ongoing-title">
                {ongoing.map(competition => (
                  <WcaCompetitionRow key={competition.id} competition={competition} language={language} featured />
                ))}
              </ul>
            </section>
          ) : null}

          {competitions?.length === 0 && ongoingAll.length > 0 ? null : (
          <section className="mt-4 sm:mt-6" aria-labelledby="wca-agenda-title">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-3">
              <h2
                id="wca-agenda-title"
                className="text-sm font-semibold tracking-tight text-ink"
              >
                {t(pastPeriod ? "wca.pastTitle" : "wca.agendaTitle")}
              </h2>
              {competitions ? (
                <p
                  className="text-xs tabular-nums text-muted"
                  role="status"
                  aria-live="polite"
                >
                  {t("wca.agendaSubtitle", { count: visible.length })}
                </p>
              ) : null}
            </div>

            {competitionsQuery.isFetching ? (
              <div className="mt-1 px-3">
                <RefreshIndicator label={t("wca.refreshing")} />
              </div>
            ) : null}

            {competitionsQuery.isLoading ? (
              <SkeletonList rows={6} label={t("wca.loading")} />
            ) : null}

            {competitionsQuery.isError ? (
              <StatusFeedback tone="danger" title={t("wca.loadFailed")} onRetry={() => void competitionsQuery.refetch()}>
                {errorMessage(competitionsQuery.error, t)}
              </StatusFeedback>
            ) : null}

            {competitions?.length === 0 && ongoingAll.length === 0 ? (
              <EmptyState
                icon={<Calendar3 className="text-2xl" />}
                title={t("wca.empty")}
                description={t("wca.emptyHint")}
              />
            ) : null}

            {competitions?.length ? (
              visible.length === 0 ? (
                <EmptyState
                  icon={<Trophy className="text-2xl" />}
                  title={t("wca.searchEmpty")}
                  action={
                    <Button
                      type="button"
                      variant="secondary"
                      size="plain"
                      className="px-3 py-1.5 text-xs"
                      onClick={() => setQuery("")}
                    >
                      {t("wca.clearSearch")}
                    </Button>
                  }
                />
              ) : (
                <>
                  <WcaCompetitionList groups={groups} language={language} />
                  {phone && visible.length > phoneLimit ? (
                    <Button
                      type="button"
                      variant="soft"
                      size="sm"
                      className="mt-4 w-full"
                      onClick={() => setPhoneLimit(value => value + PHONE_STEP)}
                    >
                      {t("wca.showMore", { count: visible.length - phoneLimit })}
                    </Button>
                  ) : null}
                  {totalPages > 1 && !phone ? (
                    <nav
                      className="mt-6 flex items-center justify-center gap-3"
                      aria-label={t("wca.pagination")}
                    >
                      <Button
                        type="button"
                        variant="secondary"
                        size="plain"
                        className="px-3 py-1.5 text-xs"
                        disabled={currentPage === 1}
                        onClick={() => setPage(value => Math.max(1, value - 1))}
                      >
                        {t("wca.pagePrev")}
                      </Button>
                      <span className="text-sm text-muted">
                        {t("wca.pageInfo", {
                          page: currentPage,
                          total: totalPages,
                        })}
                      </span>
                      <Button
                        type="button"
                        variant="secondary"
                        size="plain"
                        className="px-3 py-1.5 text-xs"
                        disabled={currentPage === totalPages}
                        onClick={() =>
                          setPage(value => Math.min(totalPages, value + 1))
                        }
                      >
                        {t("wca.pageNext")}
                      </Button>
                    </nav>
                  ) : null}
                </>
              )
            ) : null}
          </section>
          )}

          {showRecentPast ? (
            <section className="mt-6 sm:mt-8" aria-labelledby="wca-recent-past-title">
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-3">
                <h2 id="wca-recent-past-title" className="text-sm font-semibold tracking-tight text-ink">
                  {t("wca.recentPastTitle")}
                </h2>
                {pastQuery.data ? (
                  <p className="text-xs tabular-nums text-muted">
                    {t(countryIso2 ? "wca.recentPastYear" : "wca.recentPastWorld", { count: recentPast.length })}
                  </p>
                ) : null}
              </div>
              {pastQuery.isLoading ? <SkeletonList rows={3} label={t("wca.loading")} /> : null}
              {pastQuery.isError ? (
                <StatusFeedback tone="danger" title={t("wca.loadFailed")} onRetry={() => void pastQuery.refetch()}>
                  {errorMessage(pastQuery.error, t)}
                </StatusFeedback>
              ) : null}
              {pastQuery.data && recentPast.length === 0 ? (
                <p className="mb-0 px-3 text-sm text-muted">{t("wca.recentPastEmpty")}</p>
              ) : null}
              {recentPast.length ? (
                <>
                  <ul className="m-0 grid list-none grid-cols-1 gap-2 p-0 md:grid-cols-2 xl:grid-cols-3" aria-labelledby="wca-recent-past-title">
                    {recentPast.slice(0, pastLimit).map(competition => (
                      <WcaCompetitionRow key={competition.id} competition={competition} language={language} />
                    ))}
                  </ul>
                  {recentPast.length > pastLimit ? (
                    <Button
                      type="button"
                      variant="soft"
                      size="sm"
                      className="mt-4 w-full sm:mx-auto sm:flex sm:w-auto"
                      onClick={() => setPastLimit(value => value + PAST_STEP * 2)}
                    >
                      {t("wca.showMore", { count: recentPast.length - pastLimit })}
                    </Button>
                  ) : null}
                </>
              ) : null}
            </section>
          ) : null}

          <p className="mt-6 text-sm text-muted max-sm:hidden">{t("wca.footer")}</p>
        </div>
      )}
    </div>
  );
}
