import { WcaLoadError } from "@/features/wca/components/WcaLoadError";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearch } from "wouter";
import { Button } from "@/components/ui/Button";
import { PersonCircle } from "@/components/ui/Icon";
import { EmptyState, SkeletonList } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import { wcaEventName } from "@/lib/wcaEvents";
import { cn } from "@/lib/utils";
import { EXPORT_EVENT_IDS, type ExportRankType } from "../../../../../shared/wcaExport";
import { flagEmoji } from "../lib/wcaCalendar";
import { formatWcaRecordValue } from "../lib/wcaRecords";
import { holdDays, holdDuration, holdLabel } from "../lib/exportView";
import { readRankingsMemory, restoreScroll, writeRankingsMemory } from "../lib/rankingsMemory";
import { foldText, matchesPerson } from "../lib/textSearch";
import { RankingsFilters, RANKING_VIEWS, controlsFor, type RankingsFilterState } from "./RankingsFilters";
import { RecordsPanel } from "./RecordsPanel";
import { RecentRecordsList } from "./RecentRecordsList";
import { RecordDetailDialog, type RecordTarget } from "./RecordDetailDialog";
import { RankMark } from "@/components/ui/RankMark";

const PAGE = 50;
/** Row colors of the podium places in a ranking. */
const MEDAL_ROW: Record<number, string> = {
  1: "bg-medal-gold-soft",
  2: "bg-medal-silver-soft",
  3: "bg-medal-bronze-soft",
};
const DEFAULT_FILTERS: RankingsFilterState = { view: "top", query: "", scope: "VN", eventId: "333", recordsEventId: "", type: "single", tag: "ALL" };

/** `inline`: đứng giữa dòng chữ khác nên có gạch chân, không chỉ phân biệt bằng màu. */
function Person({ id, name, inline = false }: { id: string; name: string; inline?: boolean }) {
  return (
    <Link href={`/wca/persons/${id}`} className={cn("text-ink hover:text-primary hover:underline", inline && "underline decoration-line underline-offset-2")}>
      {name}
    </Link>
  );
}

function Pending({ error, onRetry, query }: { error?: unknown; onRetry?: () => void; query?: string }) {
  const { t } = useLanguage();
  if (query) return <EmptyState title={t("wcax.filter.noMatch", { query })} />;
  if (error)
    return (
      <WcaLoadError error={error} onRetry={onRetry} />
    );
  return <EmptyState title={t("wcax.rank.pending")} description={t("wcax.rank.pendingHint")} />;
}

function TopList({ scope, eventId, type, query, limit, onMore }: { scope: string; eventId: string; type: ExportRankType; query: string; limit: number; onMore: () => void }) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const [detail, setDetail] = useState<RecordTarget | null>(null);
  const rankScope = scope;
  const result = useQuery(trpc.wca.exportRanking.queryOptions({ scope: rankScope, eventId: eventId as (typeof EXPORT_EVENT_IDS)[number], type }, { staleTime: 60 * 60 * 1000, retry: false }));
  const needle = foldText(query);
  const entries = (result.data?.entries ?? []).filter(entry => matchesPerson(entry, needle));
  if (result.isLoading) return <SkeletonList rows={6} label={t("wcax.loading")} />;
  if (entries.length === 0) return <Pending error={result.error} onRetry={() => void result.refetch()} query={result.data?.entries.length ? query.trim() : undefined} />;
  return (
    <div className="flex flex-col gap-3">
      <ol className="m-0 flex list-none flex-col gap-1 p-0">
        {entries.slice(0, limit).map(entry => {
          const value = formatWcaRecordValue(eventId, type, entry.best);
          return (
            <li
              key={`${entry.personId}-${entry.rank}`}
              className={cn("grid grid-cols-[2.75rem_1fr_auto] items-center gap-3 rounded-lg px-3 py-2", MEDAL_ROW[entry.rank] ?? "odd:bg-surface-2/60")}
            >
              <RankMark rank={entry.rank} />
              <span className="min-w-0 [overflow-wrap:anywhere] text-sm font-medium">
                {rankScope === "world" || rankScope.startsWith("_") ? <span className="mr-1.5" aria-hidden="true">{flagEmoji(entry.countryIso2)}</span> : null}
                <Person id={entry.personId} name={entry.name} />
              </span>
              <button
                type="button"
                className="rounded-md px-1.5 py-0.5 text-sm font-semibold tabular-nums text-ink hover:bg-surface-3 hover:text-primary focus-visible:ring-2 focus-visible:ring-primary"
                aria-label={t("wcax.detail.open", { value })}
                onClick={() =>
                  setDetail({ eventId, kind: type, value: entry.best, scope: rankScope, person: { id: entry.personId, name: entry.name, countryIso2: entry.countryIso2 } })
                }
              >
                {value}
              </button>
            </li>
          );
        })}
      </ol>
      <RecordDetailDialog target={detail} onClose={() => setDetail(null)} />
      {entries.length > limit ? (
        <Button type="button" variant="soft" size="sm" className="w-full" onClick={onMore}>
          {t("wcax.showMoreRows", { count: entries.length - limit })}
        </Button>
      ) : null}
    </div>
  );
}

function WrHistory({ eventId, type, query: search }: { eventId: string; type: ExportRankType; query: string }) {
  const { language, t } = useLanguage();
  const trpc = useTRPC();
  const needle = foldText(search);
  const query = useQuery(trpc.wca.exportWrHistory.queryOptions({ eventId: eventId as (typeof EXPORT_EVENT_IDS)[number], type }, { staleTime: 60 * 60 * 1000, retry: false }));
  const steps = query.data?.steps ?? [];
  const today = new Date().toISOString().slice(0, 10);
  const rows = steps.map((step, index) => {
    const until = steps[index + 1]?.date ?? today;
    return { step, days: holdDays(step.date, until), label: holdLabel(holdDuration(step.date, until), language), current: index === steps.length - 1 };
  });
  const longest = rows.reduce((best, row) => (row.days > best ? row.days : best), 0);
  const shown = rows.filter(row => matchesPerson(row.step, needle));
  return (
    <div className="flex flex-col gap-4">
      {query.isLoading ? <SkeletonList rows={6} label={t("wcax.loading")} /> : null}
      {!query.isLoading && shown.length === 0 ? <Pending error={query.error} onRetry={() => void query.refetch()} query={steps.length ? search.trim() : undefined} /> : null}
      {shown.length > 0 ? (
        <ol className="m-0 flex list-none flex-col gap-1.5 p-0">
          {[...shown].reverse().map(({ step, days, label, current }) => (
            <li key={`${step.date}-${step.value}`} className={cn("rounded-lg px-3 py-2.5", current ? "bg-primary-soft" : "bg-surface-2/60")}>
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-display text-xl tabular-nums text-ink">{formatWcaRecordValue(eventId, type, step.value)}</span>
                <span className="text-xs text-muted">
                  {current ? t("wcax.rank.current") : t("wcax.rank.held", { time: label })}
                  {current && label ? ` · ${t("wcax.rank.heldSoFar", { time: label })}` : ""}
                </span>
              </div>
              <div className="mt-0.5 flex items-center justify-between gap-3 text-xs text-muted">
                <span className="min-w-0 [overflow-wrap:anywhere]">
                  <Person inline id={step.personId} name={step.name} /> · {step.date}
                </span>
                {days > 0 && days === longest ? <span className="shrink-0 font-semibold text-primary">{t("wcax.rank.longest")}</span> : null}
              </div>
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  );
}

function StatCard({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  if (count === 0) return null;
  return (
    <section className="rounded-panel bg-surface px-4 py-4">
      <h3 className="mb-2 mt-0 text-sm font-semibold tracking-tight text-ink">{title}</h3>
      {children}
    </section>
  );
}

function CountList({ rows, unit }: { rows: Array<{ personId: string; name: string; count: number }>; unit: string }) {
  return (
    <ol className="m-0 flex list-none flex-col gap-1.5 p-0 text-sm">
      {rows.map((row, index) => (
        <li key={row.personId} className="grid grid-cols-[1.5rem_1fr_auto] items-baseline gap-2">
          <span className="tabular-nums text-muted">{index + 1}</span>
          <span className="min-w-0 [overflow-wrap:anywhere]"><Person id={row.personId} name={row.name} /></span>
          <span className="tabular-nums font-semibold">{row.count} <span className="font-normal text-muted">{unit}</span></span>
        </li>
      ))}
    </ol>
  );
}

function VnStats({ query: search }: { query: string }) {
  const { language, t } = useLanguage();
  const trpc = useTRPC();
  const query = useQuery(trpc.wca.exportVnStats.queryOptions(undefined, { staleTime: 60 * 60 * 1000, retry: false }));
  const needle = foldText(search);
  const raw = query.data;
  if (query.isLoading) return <SkeletonList rows={6} label={t("wcax.loading")} />;
  if (!raw) return <Pending error={query.error} onRetry={() => void query.refetch()} />;
  const keep = <T extends { personId: string; name: string }>(rows: T[]) => rows.filter(row => matchesPerson(row, needle));
  const stats = needle
    ? {
        mostCompetitions: keep(raw.mostCompetitions),
        mostNationalRecords: keep(raw.mostNationalRecords),
        podiums: keep(raw.podiums),
        oldestNationalRecords: keep(raw.oldestNationalRecords),
        biggestCompetitions: raw.biggestCompetitions.filter(row => row.competitionId.toLowerCase().includes(needle.replace(/\s+/g, ""))),
      }
    : raw;
  const empty = Object.values(stats).every(list => list.length === 0);
  if (empty) return <Pending query={search.trim()} />;
  const today = new Date().toISOString().slice(0, 10);
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <StatCard title={t("wcax.stats.comps")} count={stats.mostCompetitions.length}>
        <CountList rows={stats.mostCompetitions} unit={t("wcax.stats.unitComps")} />
      </StatCard>
      <StatCard title={t("wcax.stats.nr")} count={stats.mostNationalRecords.length}>
        <CountList rows={stats.mostNationalRecords} unit={t("wcax.stats.unitNr")} />
      </StatCard>
      <StatCard title={t("wcax.stats.podiums")} count={stats.podiums.length}>
        <ol className="m-0 flex list-none flex-col gap-1.5 p-0 text-sm">
          {stats.podiums.map((row, index) => (
            <li key={row.personId} className="grid grid-cols-[1.5rem_1fr_auto] items-baseline gap-2">
              <span className="tabular-nums text-muted">{index + 1}</span>
              <span className="min-w-0 [overflow-wrap:anywhere]"><Person id={row.personId} name={row.name} /></span>
              <span className="tabular-nums text-xs text-muted">🥇{row.gold} 🥈{row.silver} 🥉{row.bronze}</span>
            </li>
          ))}
        </ol>
      </StatCard>
      <StatCard title={t("wcax.stats.biggest")} count={stats.biggestCompetitions.length}>
        <ol className="m-0 flex list-none flex-col gap-1.5 p-0 text-sm">
          {stats.biggestCompetitions.map((row, index) => (
            <li key={row.competitionId} className="grid grid-cols-[1.5rem_1fr_auto] items-baseline gap-2">
              <span className="tabular-nums text-muted">{index + 1}</span>
              <span className="min-w-0 [overflow-wrap:anywhere]"><Link href={`/wca/competitions/${row.competitionId}`} className="text-ink hover:text-primary hover:underline">{row.competitionId}</Link></span>
              <span className="tabular-nums font-semibold">{row.count} <span className="font-normal text-muted">{t("wcax.stats.unitPeople")}</span></span>
            </li>
          ))}
        </ol>
      </StatCard>
      <StatCard title={t("wcax.stats.oldestNr")} count={stats.oldestNationalRecords.length}>
        <ol className="m-0 flex list-none flex-col gap-1 p-0 text-sm">
          {stats.oldestNationalRecords.map(row => (
            <li key={`${row.eventId}-${row.type}`} className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 [overflow-wrap:anywhere]">
                <span className="font-medium">{wcaEventName(row.eventId, language)}</span>{" "}
                <span className="text-xs text-muted">{t(row.type === "single" ? "wca.mine.pr.single" : "wca.mine.pr.average")} · <Person inline id={row.personId} name={row.name} /></span>
              </span>
              <span className="shrink-0 tabular-nums text-xs text-muted">
                {formatWcaRecordValue(row.eventId, row.type, row.value)} · {holdLabel(holdDuration(row.date, today), language)}
              </span>
            </li>
          ))}
        </ol>
      </StatCard>
    </div>
  );
}

function RecentRecords({ tag, query }: { tag: RankingsFilterState["tag"]; query: string }) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const recent = useQuery(trpc.wca.recentRecords.queryOptions(undefined, { staleTime: 5 * 60 * 1000, retry: 0 }));
  const needle = foldText(query);
  const records = recent.data?.filter(record => matchesPerson({ name: record.personName, personId: record.wcaId }, needle));
  if (needle && recent.data?.length && records?.length === 0) return <Pending query={query.trim()} />;
  return (
    <div className="flex flex-col gap-3">
      <p className="m-0 px-1 text-xs text-muted">{t("records.recent.description")}</p>
      <RecentRecordsList
        records={records}
        tag={tag}
        isLoading={recent.isLoading}
        isError={recent.isError}
        error={recent.error}
        onRetry={() => void recent.refetch()}
      />
    </div>
  );
}

function useDebounced(value: string, delay = 350) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

/** People found on the whole WCA, for a name or WCA ID that is not in the list on screen. */
function GlobalPeopleSearch({ query }: { query: string }) {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const term = useDebounced(query.trim());
  const search = useQuery(trpc.wca.search.queryOptions({ q: term }, { enabled: term.length >= 2, staleTime: 10 * 60 * 1000, retry: false }));
  if (term.length < 2) return null;
  const people = search.data?.people ?? [];
  return (
    <section aria-labelledby="wca-global-search" className="flex flex-col gap-2">
      <h3 id="wca-global-search" className="m-0 px-1 text-sm font-semibold tracking-tight text-ink">
        {t("wcax.filter.global")}
      </h3>
      {search.isLoading ? <SkeletonList rows={2} label={t("wcax.loading")} /> : null}
      {search.isError ? (
        <WcaLoadError error={search.error} onRetry={() => void search.refetch()} />
      ) : null}
      {search.data && people.length === 0 ? <EmptyState compact title={t("wcax.search.empty")} /> : null}
      {people.length > 0 ? (
        <ul className="m-0 grid list-none gap-2 p-0 sm:grid-cols-2 xl:grid-cols-3">
          {people.map(person => (
            <li key={person.wcaId}>
              <Link href={`/wca/persons/${person.wcaId}`} className="flex items-center gap-3 rounded-panel bg-surface px-4 py-3 transition-colors hover:bg-surface-2">
                {person.avatarUrl ? (
                  <img src={person.avatarUrl} alt="" className="size-10 rounded-full object-cover" loading="lazy" />
                ) : (
                  <PersonCircle className="text-4xl text-muted" aria-hidden="true" />
                )}
                <span className="min-w-0">
                  <span className="block [overflow-wrap:anywhere] text-sm font-semibold text-ink">{person.name}</span>
                  <span className="block text-xs text-muted">
                    {person.wcaId} · {flagEmoji(person.countryIso2)} {person.countryName}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}


export function rankingViewFromSearch(search: string): RankingsFilterState["view"] {
  const requested = new URLSearchParams(search).get("view");
  return RANKING_VIEWS.find(view => view === requested) ?? "top";
}

/** Dòng ngay trên bảng: đang xem loại kết quả nào, môn nào, phạm vi nào và số liệu của ngày nào. */
function RankingsCaption({ filters, countries, date }: { filters: RankingsFilterState; countries: ReadonlyArray<{ iso2: string; name: string }>; date?: string }) {
  const { language, t } = useLanguage();
  const { view, scope, eventId, recordsEventId, type } = filters;
  if (view === "recent") return null;
  const scopeName =
    view === "stats"
      ? (countries.find(item => item.iso2 === "VN")?.name ?? t("wcax.rank.vn"))
      : view === "history" || scope === "world"
        ? t("wcax.rank.world")
        : scope.startsWith("_")
          ? t(`records.continent.${scope}`)
          : (countries.find(item => item.iso2 === scope)?.name ?? scope);
  const parts = [
    view === "top" || view === "history" ? `${wcaEventName(eventId, language)} ${t(type === "single" ? "wca.mine.pr.single" : "wca.mine.pr.average")}` : null,
    view === "records" ? (recordsEventId ? wcaEventName(recordsEventId, language) : t("wcax.filter.allEvents")) : null,
    scopeName,
    view === "records" ? t("wcax.rank.liveSource") : date ? t("wcax.rank.asOf", { date }) : null,
  ];
  return <p className="m-0 px-1 text-xs text-muted">{parts.filter(Boolean).join(" · ")}</p>;
}

export function RankingsPanel() {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const search = useSearch();
  const requestedView = rankingViewFromSearch(search);
  const [remembered] = useState(readRankingsMemory);
  const [filters, setFilters] = useState<RankingsFilterState>(() => ({ ...DEFAULT_FILTERS, ...remembered?.filters, view: requestedView }));
  const [limit, setLimit] = useState(remembered?.limit ?? PAGE);
  const scroller = useRef<HTMLDivElement>(null);
  const applyFilters = (next: RankingsFilterState) => {
    setFilters(next);
    setLimit(PAGE);
    writeRankingsMemory({ filters: next, limit: PAGE, scroll: { page: 0, panel: 0 } });
  };
  useEffect(() => (remembered ? restoreScroll(remembered.scroll, () => scroller.current) : undefined), [remembered]);
  // Sắp mở một người hay một giải: ghi lại chỗ đang đứng. Liên kết trong hộp chi tiết cũng đi qua đây.
  const rememberPlace = (event: React.MouseEvent) => {
    if (!(event.target as Element).closest?.("a[href^='/']")) return;
    writeRankingsMemory({ filters, limit, scroll: { page: window.scrollY, panel: scroller.current?.scrollTop ?? 0 } });
  };
  useEffect(() => {
    setFilters(current => current.view === requestedView ? current : { ...current, view: requestedView });
  }, [requestedView]);
  const changeFilters = (patch: Partial<RankingsFilterState>) => {
    applyFilters({ ...filters, ...patch });
    if (patch.view) {
      const url = new URL(window.location.href);
      if (patch.view === "top") url.searchParams.delete("view");
      else url.searchParams.set("view", patch.view);
      window.history.replaceState(window.history.state, "", url);
    }
  };
  const meta = useQuery(trpc.wca.exportMeta.queryOptions(undefined, { staleTime: 60 * 60 * 1000, retry: false }));
  const countries = useQuery(trpc.wca.countries.queryOptions(undefined, { staleTime: 24 * 60 * 60 * 1000, retry: 1 }));
  const scopeOptions = useMemo(
    () => ({ countries: (countries.data ?? []).filter(country => /^[A-Z]{2}$/.test(country.iso2)) }),
    [countries.data]
  );
  const date = meta.data?.exportDate?.slice(0, 10);
  const { view, query, scope, eventId, recordsEventId, type, tag } = filters;
  const fromExport = view === "top" || view === "history" || view === "stats";
  const show = controlsFor(view);
  const activeCount = (Object.keys(DEFAULT_FILTERS) as Array<keyof RankingsFilterState>).filter(key => key !== "view" && filters[key] !== DEFAULT_FILTERS[key]).length;
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 sm:gap-5 desk:h-full desk:min-h-0" onClickCapture={rememberPlace}>
      <RankingsFilters
        state={filters}
        scopeOptions={scopeOptions}
        activeCount={activeCount}
        onChange={changeFilters}
        onReset={() => applyFilters({ ...DEFAULT_FILTERS, view: filters.view })}
      />
      {/* Máy tính: bảng xếp hạng cuộn trong khung riêng, bộ lọc và nguồn dữ liệu đứng yên, trang vừa một màn hình. */}
      <RankingsCaption filters={filters} countries={scopeOptions.countries} date={date} />
      <div ref={scroller} className="flex flex-col gap-4 sm:gap-5 desk:-mx-1 desk:min-h-0 desk:flex-1 desk:overflow-y-auto desk:px-1 desk:scroll-hidden">
      <div role="region" aria-label={t(`wcax.view.${view}`)}>
        {view === "top" ? (
          <TopList scope={show.scope ? scope : "world"} eventId={eventId} type={type} query={query} limit={limit} onMore={() => setLimit(value => value + PAGE)} />
        ) : view === "records" ? (
          <RecordsPanel scope={scope} eventId={recordsEventId} query={query} />
        ) : view === "recent" ? (
          <RecentRecords tag={tag} query={query} />
        ) : view === "history" ? (
          <WrHistory eventId={eventId} type={type} query={query} />
        ) : (
          <VnStats query={query} />
        )}
      </div>
      <GlobalPeopleSearch query={query} />
      </div>
      {fromExport ? (
        <p className="m-0 px-1 text-xs text-muted wrap-anywhere">
          {date ? t("wcax.rank.source", { date }) : t("wcax.rank.sourceNoDate")}
        </p>
      ) : null}
    </div>
  );
}
