import { useEffect, useMemo, useState } from "react";
import {
  EmptyState,
  IconButton,
  PageHeader,
  RefreshIndicator,
  SkeletonList,
  StatusFeedback, pageContainerClass } from "@/components/ui/StudioUI";
import { Calendar3, ExternalLink, LayoutGrid, Trophy } from "@/components/ui/Icon";
import { LayoutSheet } from "@/components/common/LayoutSheet";
import { useLayoutPrefs, type BlockDef } from "@/lib/layoutPrefs";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import { errorMessage } from "@/lib/apiError";
import { useLanguage } from "@/contexts/LanguageContext";
import { useMediaQuery } from "@/features/play/lib/useMediaQuery";
import { Button, buttonClass } from "@/components/ui/Button";
import { PillTabs } from "@/components/ui/DesignSystem";
import {
  CommunityPanel,
  MyCompetitionsPanel,
  NearbyPanel,
  PeoplePanel,
  RankingsPanel,
  RecordsPanel,
  WcaCalendarFilters,
  WcaCompetitionList,
  groupByMonth,
  matchesQuery,
} from "@/features/wca";
import { LiveCompetitionList } from "@/features/wca-live";

const TABS = ["calendar", "live", "records", "rankings", "mine", "nearby", "people", "community"] as const;
const WCA_LAYOUT_BLOCKS: readonly BlockDef[] = TABS.map(id => ({ id, presets: ["focus", "balanced", "analysis"] }));
const WCA_CALENDAR_URL = "https://www.worldcubeassociation.org/competitions";

export default function WcaCompetitions() {
  const { language, t } = useLanguage();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [countryIso2, setCountryIso2] = useState("");
  const [query, setQuery] = useState("");
  const [layoutOpen, setLayoutOpen] = useState(false);
  const layoutPrefs = useLayoutPrefs("wca", WCA_LAYOUT_BLOCKS);
  const chosenTabs = layoutPrefs.orderedDefs.filter(def => layoutPrefs.isVisible(def.id)).map(def => def.id as (typeof TABS)[number]);
  const tabIds = chosenTabs.length ? chosenTabs : [...TABS];
  const [tab, setTab] = useState<(typeof TABS)[number]>(() => {
    const requested = new URLSearchParams(window.location.search).get("tab");
    return TABS.find(id => id === requested) ?? tabIds[0];
  });
  // Tab được mở bằng liên kết vẫn hiện dù người dùng đã ẩn.
  const shownTabs = tabIds.includes(tab) ? tabIds : [...tabIds, tab];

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

  const competitions = competitionsQuery.data;
  const visible = useMemo(
    () =>
      (competitions ?? []).filter(competition =>
        matchesQuery(competition, query)
      ),
    [competitions, query]
  );
  useEffect(() => {
    setPage(1);
    setPhoneLimit(PHONE_STEP);
  }, [year, month, countryIso2, query]);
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
    setCountryIso2("");
    setQuery("");
  };

  return (
    <div className={pageContainerClass("wide")}>
      <PageHeader
        quiet
        title={t("wca.title")}
        description={t("wca.description")}
        compactOnMobile
      />
      <div className="mb-3 flex items-center justify-between gap-2 sm:mb-6 sm:justify-center">
      {phone ? (
        <PillTabs
          className="min-w-0"
          variant="soft"
          label={t("wca.tabs")}
          value={tab}
          onChange={setTab}
          options={shownTabs.map(id => ({ value: id, label: t(`wca.tab.${id}`) }))}
        />
      ) : null}
      <div
        role="tablist"
        aria-label={t("wca.tabs")}
        className="flex gap-2 overflow-x-auto max-sm:hidden short:hidden sm:flex-wrap sm:justify-center sm:overflow-visible"
      >
        {shownTabs.map(id => (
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
            onClick={() => setTab(id)}
          >
            {t(`wca.tab.${id}`)}
          </Button>
        ))}
      </div>
        <a
          href={WCA_CALENDAR_URL}
          target="_blank"
          rel="noreferrer"
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold text-primary transition-colors hover:bg-primary-soft"
        >
          {t("wca.openCalendar")}
          <ExternalLink className="text-sm" aria-hidden="true" />
        </a>
        <IconButton label={t("layout.open")} icon={<LayoutGrid aria-hidden="true" />} onClick={() => setLayoutOpen(true)} className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-muted transition hover:bg-surface-2" />
      </div>
      {tab === "live" ? (
        <div role="tabpanel" id="wca-panel-live" aria-labelledby="wca-tab-live">
          <LiveCompetitionList />
        </div>
      ) : tab === "records" ? (
        <div role="tabpanel" id="wca-panel-records" aria-labelledby="wca-tab-records">
          <RecordsPanel />
        </div>
      ) : tab === "rankings" ? (
        <div role="tabpanel" id="wca-panel-rankings" aria-labelledby="wca-tab-rankings">
          <RankingsPanel />
        </div>
      ) : tab === "mine" ? (
        <div role="tabpanel" id="wca-panel-mine" aria-labelledby="wca-tab-mine">
          <MyCompetitionsPanel />
        </div>
      ) : tab === "nearby" ? (
        <div role="tabpanel" id="wca-panel-nearby" aria-labelledby="wca-tab-nearby">
          <NearbyPanel />
        </div>
      ) : tab === "people" ? (
        <div role="tabpanel" id="wca-panel-people" aria-labelledby="wca-tab-people">
          <PeoplePanel />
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
          {competitions || competitionsQuery.isLoading ? (
            <div className="-mt-2 mb-6 flex flex-wrap gap-2 text-sm max-sm:hidden short:hidden">
              <span className="inline-flex items-center gap-2 rounded-full bg-surface px-3 py-1.5 text-ink">
                <Calendar3 className="text-muted" aria-hidden="true" />
                {competitions
                  ? t("wca.resultsCount", { count: competitions.length })
                  : t("wca.loading")}
              </span>
            </div>
          ) : null}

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

          <section className="mt-4 sm:mt-6" aria-labelledby="wca-agenda-title">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-3">
              <h2
                id="wca-agenda-title"
                className="text-sm font-semibold tracking-tight text-ink"
              >
                {t("wca.agendaTitle")}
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

            {competitions?.length === 0 ? (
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

          <p className="mt-6 text-sm text-muted max-sm:hidden">{t("wca.footer")}</p>
        </div>
      )}
      <LayoutSheet
        open={layoutOpen}
        onOpenChange={setLayoutOpen}
        title={t("wca.layout.title")}
        preset={layoutPrefs.layout.preset}
        presets={[]}
        blocksLabel={t("wca.layout.tabs")}
        blocks={layoutPrefs.orderedDefs.map(def => ({ id: def.id, label: t(`wca.tab.${def.id}`), visible: layoutPrefs.isVisible(def.id) }))}
        onPreset={layoutPrefs.setPreset}
        onToggle={layoutPrefs.setVisible}
        onReorder={layoutPrefs.setOrder}
        onReset={layoutPrefs.reset}
        custom={layoutPrefs.custom}
        device={layoutPrefs.device}
      />
    </div>
  );
}
