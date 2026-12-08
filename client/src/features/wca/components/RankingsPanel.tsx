import { useState } from "react";
import { Link } from "wouter";
import { Button } from "@/components/ui/Button";
import { PillTabs } from "@/components/ui/DesignSystem";
import { Select } from "@/components/ui/Select";
import { EmptyState, SkeletonList, StatusFeedback } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { errorMessage } from "@/lib/apiError";
import { useQuery } from "@tanstack/react-query";
import { useTRPC } from "@/lib/trpc";
import { wcaEventName } from "@/lib/wcaEvents";
import { cn } from "@/lib/utils";
import { EXPORT_EVENT_IDS, type ExportRankType, type ExportScope } from "../../../../../shared/wcaExport";
import { flagEmoji } from "../lib/wcaCalendar";
import { formatWcaRecordValue } from "../lib/wcaRecords";
import { holdDays, holdDuration, holdLabel } from "../lib/exportView";

type View = "top" | "history" | "stats";
const PAGE = 50;

function Person({ id, name }: { id: string; name: string }) {
  return (
    <Link href={`/wca/persons/${id}`} className="text-ink hover:text-primary hover:underline">
      {name}
    </Link>
  );
}

function EventPicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { language, t } = useLanguage();
  return (
    <Select value={value} onChange={event => onChange(event.target.value)} aria-label={t("wcax.event")} className="w-full sm:w-56">
      {EXPORT_EVENT_IDS.map(id => (
        <option key={id} value={id}>
          {wcaEventName(id, language)}
        </option>
      ))}
    </Select>
  );
}

function TypeTabs({ value, onChange }: { value: ExportRankType; onChange: (value: ExportRankType) => void }) {
  const { t } = useLanguage();
  return (
    <PillTabs
      value={value}
      onChange={onChange}
      label={t("wcax.rank.type")}
      variant="soft"
      options={[
        { value: "single", label: t("wca.mine.pr.single") },
        { value: "average", label: t("wca.mine.pr.average") },
      ]}
    />
  );
}

function Pending({ error, onRetry }: { error?: unknown; onRetry?: () => void }) {
  const { t } = useLanguage();
  if (error)
    return (
      <StatusFeedback tone="danger" title={t("wcax.failed")} onRetry={onRetry}>
        {errorMessage(error, t)}
      </StatusFeedback>
    );
  return <EmptyState title={t("wcax.rank.pending")} description={t("wcax.rank.pendingHint")} />;
}

function TopList() {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const [scope, setScope] = useState<ExportScope>("VN");
  const [eventId, setEventId] = useState("333");
  const [type, setType] = useState<ExportRankType>("single");
  const [limit, setLimit] = useState(PAGE);
  const query = useQuery(trpc.wca.exportRanking.queryOptions({ scope, eventId: eventId as (typeof EXPORT_EVENT_IDS)[number], type }, { staleTime: 60 * 60 * 1000, retry: false }));
  const entries = query.data?.entries ?? [];
  const reset = () => setLimit(PAGE);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <PillTabs
          value={scope}
          onChange={value => {
            setScope(value);
            reset();
          }}
          label={t("wcax.rank.scope")}
          variant="soft"
          options={[
            { value: "VN", label: `${flagEmoji("VN")} ${t("wcax.rank.vn")}` },
            { value: "world", label: t("wcax.rank.world") },
          ]}
        />
        <TypeTabs
          value={type}
          onChange={value => {
            setType(value);
            reset();
          }}
        />
        <EventPicker
          value={eventId}
          onChange={value => {
            setEventId(value);
            reset();
          }}
        />
      </div>
      {query.isLoading ? <SkeletonList rows={6} label={t("wcax.loading")} /> : null}
      {!query.isLoading && entries.length === 0 ? <Pending error={query.error} onRetry={() => void query.refetch()} /> : null}
      {entries.length > 0 ? (
        <>
          <ol className="m-0 flex list-none flex-col gap-1 p-0">
            {entries.slice(0, limit).map(entry => (
              <li
                key={`${entry.personId}-${entry.rank}`}
                className={cn("grid grid-cols-[2.75rem_1fr_auto] items-center gap-3 rounded-lg px-3 py-2", entry.rank <= 3 ? "bg-primary-soft" : "odd:bg-surface-2/60")}
              >
                <span className={cn("tabular-nums", entry.rank <= 3 ? "font-display text-xl text-ink" : "text-sm text-muted")}>{entry.rank}</span>
                <span className="min-w-0 truncate text-sm font-medium">
                  <Person id={entry.personId} name={entry.name} />{" "}
                  {scope === "world" ? <span className="text-xs text-muted">{flagEmoji(entry.countryIso2)}</span> : null}
                </span>
                <span className="tabular-nums text-sm font-semibold text-ink">{formatWcaRecordValue(eventId, type, entry.best)}</span>
              </li>
            ))}
          </ol>
          {entries.length > limit ? (
            <Button type="button" variant="soft" size="sm" className="w-full" onClick={() => setLimit(limit + PAGE)}>
              {t("wcax.showMoreRows", { count: entries.length - limit })}
            </Button>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

function WrHistory() {
  const { language, t } = useLanguage();
  const trpc = useTRPC();
  const [eventId, setEventId] = useState("333");
  const [type, setType] = useState<ExportRankType>("single");
  const query = useQuery(trpc.wca.exportWrHistory.queryOptions({ eventId: eventId as (typeof EXPORT_EVENT_IDS)[number], type }, { staleTime: 60 * 60 * 1000, retry: false }));
  const steps = query.data?.steps ?? [];
  const today = new Date().toISOString().slice(0, 10);
  const rows = steps.map((step, index) => {
    const until = steps[index + 1]?.date ?? today;
    return { step, days: holdDays(step.date, until), label: holdLabel(holdDuration(step.date, until), language), current: index === steps.length - 1 };
  });
  const longest = rows.reduce((best, row) => (row.days > best ? row.days : best), 0);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <TypeTabs value={type} onChange={setType} />
        <EventPicker value={eventId} onChange={setEventId} />
      </div>
      {query.isLoading ? <SkeletonList rows={6} label={t("wcax.loading")} /> : null}
      {!query.isLoading && steps.length === 0 ? <Pending error={query.error} onRetry={() => void query.refetch()} /> : null}
      {rows.length > 0 ? (
        <ol className="m-0 flex list-none flex-col gap-1.5 p-0">
          {[...rows].reverse().map(({ step, days, label, current }) => (
            <li key={`${step.date}-${step.value}`} className={cn("rounded-lg px-3 py-2.5", current ? "bg-primary-soft" : "bg-surface-2/60")}>
              <div className="flex items-baseline justify-between gap-3">
                <span className="font-display text-xl tabular-nums text-ink">{formatWcaRecordValue(eventId, type, step.value)}</span>
                <span className="text-xs text-muted">
                  {current ? t("wcax.rank.current") : t("wcax.rank.held", { time: label })}
                  {current ? ` · ${label}` : ""}
                </span>
              </div>
              <div className="mt-0.5 flex items-center justify-between gap-3 text-xs text-muted">
                <span className="min-w-0 truncate">
                  <Person id={step.personId} name={step.name} /> · {step.date}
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

function StatCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-panel bg-surface px-4 py-4">
      <h3 className="mb-2 mt-0 text-sm font-semibold tracking-tight text-ink">{title}</h3>
      {children}
    </section>
  );
}

function CountList({ rows, unit }: { rows: Array<{ personId: string; name: string; count: number }>; unit: string }) {
  return (
    <ol className="m-0 flex list-none flex-col gap-0.5 p-0 text-sm">
      {rows.map((row, index) => (
        <li key={row.personId} className="grid grid-cols-[1.5rem_1fr_auto] items-baseline gap-2">
          <span className="tabular-nums text-muted">{index + 1}</span>
          <span className="min-w-0 truncate"><Person id={row.personId} name={row.name} /></span>
          <span className="tabular-nums font-semibold">{row.count} <span className="font-normal text-muted">{unit}</span></span>
        </li>
      ))}
    </ol>
  );
}

function VnStats() {
  const { language, t } = useLanguage();
  const trpc = useTRPC();
  const query = useQuery(trpc.wca.exportVnStats.queryOptions(undefined, { staleTime: 60 * 60 * 1000, retry: false }));
  const stats = query.data;
  if (query.isLoading) return <SkeletonList rows={6} label={t("wcax.loading")} />;
  if (!stats) return <Pending error={query.error} onRetry={() => void query.refetch()} />;
  const today = new Date().toISOString().slice(0, 10);
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <StatCard title={t("wcax.stats.comps")}>
        <CountList rows={stats.mostCompetitions} unit={t("wcax.stats.unitComps")} />
      </StatCard>
      <StatCard title={t("wcax.stats.nr")}>
        <CountList rows={stats.mostNationalRecords} unit={t("wcax.stats.unitNr")} />
      </StatCard>
      <StatCard title={t("wcax.stats.podiums")}>
        <ol className="m-0 flex list-none flex-col gap-0.5 p-0 text-sm">
          {stats.podiums.map((row, index) => (
            <li key={row.personId} className="grid grid-cols-[1.5rem_1fr_auto] items-baseline gap-2">
              <span className="tabular-nums text-muted">{index + 1}</span>
              <span className="min-w-0 truncate"><Person id={row.personId} name={row.name} /></span>
              <span className="tabular-nums text-xs text-muted">🥇{row.gold} 🥈{row.silver} 🥉{row.bronze}</span>
            </li>
          ))}
        </ol>
      </StatCard>
      <StatCard title={t("wcax.stats.biggest")}>
        <ol className="m-0 flex list-none flex-col gap-0.5 p-0 text-sm">
          {stats.biggestCompetitions.map((row, index) => (
            <li key={row.competitionId} className="grid grid-cols-[1.5rem_1fr_auto] items-baseline gap-2">
              <span className="tabular-nums text-muted">{index + 1}</span>
              <span className="min-w-0 truncate"><Link href={`/wca/competitions/${row.competitionId}`} className="text-ink hover:text-primary hover:underline">{row.competitionId}</Link></span>
              <span className="tabular-nums font-semibold">{row.count} <span className="font-normal text-muted">{t("wcax.stats.unitPeople")}</span></span>
            </li>
          ))}
        </ol>
      </StatCard>
      <StatCard title={t("wcax.stats.oldestNr")}>
        <ol className="m-0 flex list-none flex-col gap-1 p-0 text-sm">
          {stats.oldestNationalRecords.map(row => (
            <li key={`${row.eventId}-${row.type}`} className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 truncate">
                <span className="font-medium">{wcaEventName(row.eventId, language)}</span>{" "}
                <span className="text-xs text-muted">{t(row.type === "single" ? "wca.mine.pr.single" : "wca.mine.pr.average")} · <Person id={row.personId} name={row.name} /></span>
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

export function RankingsPanel() {
  const { t } = useLanguage();
  const trpc = useTRPC();
  const [view, setView] = useState<View>("top");
  const meta = useQuery(trpc.wca.exportMeta.queryOptions(undefined, { staleTime: 60 * 60 * 1000, retry: false }));
  const date = meta.data?.exportDate?.slice(0, 10);
  return (
    <div className="flex flex-col gap-5">
      <PillTabs
        value={view}
        onChange={setView}
        label={t("wcax.rank.views")}
        options={[
          { value: "top", label: t("wcax.rank.view.top") },
          { value: "history", label: t("wcax.rank.view.history") },
          { value: "stats", label: t("wcax.rank.view.stats") },
        ]}
      />
      {view === "top" ? <TopList /> : view === "history" ? <WrHistory /> : <VnStats />}
      <p className="m-0 text-xs text-muted">
        {date ? t("wcax.rank.source", { date }) : t("wcax.rank.sourceNoDate")}
      </p>
    </div>
  );
}
