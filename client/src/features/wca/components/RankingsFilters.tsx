import { useState, type ReactNode } from "react";
import { Search, SlidersHorizontal } from "@/components/ui/Icon";
import { Button } from "@/components/ui/Button";
import { PillTabs, RoundButton } from "@/components/ui/DesignSystem";
import { Select } from "@/components/ui/Select";
import { OptionsGroup, OptionsSheet } from "@/components/common/OptionsSheet";
import { useLanguage } from "@/contexts/LanguageContext";
import { useMediaQuery } from "@/features/play/lib/useMediaQuery";
import { wcaEventName } from "@/lib/wcaEvents";
import { EXPORT_EVENT_IDS, type ExportRankType } from "../../../../../shared/wcaExport";
import type { TagFilter } from "../lib/recordsView";
import { flagEmoji } from "../lib/wcaCalendar";

export const RANKING_VIEWS = ["top", "records", "recent", "history", "stats"] as const;
export type RankingView = (typeof RANKING_VIEWS)[number];

export type ScopeOptions = {
  continents: ReadonlyArray<{ id: string }>;
  countries: ReadonlyArray<{ iso2: string; name: string }>;
};

export type RankingsFilterState = {
  view: RankingView;
  query: string;
  scope: string;
  eventId: string;
  recordsEventId: string;
  type: ExportRankType;
  tag: TagFilter;
};

/** Which controls each view needs, so the bar never shows a filter that does nothing. */
export function controlsFor(view: RankingView) {
  return {
    scope: view === "top" || view === "records",
    continents: view === "records",
    event: view === "top" || view === "history" || view === "records",
    type: view === "top" || view === "history",
    tag: view === "recent",
  };
}

const PHONE_QUERY = "(max-width: 639px), (orientation: landscape) and (max-height: 540px) and (pointer: coarse)";

function ScopeSelect({ value, onChange, options, withContinents }: { value: string; onChange: (value: string) => void; options: ScopeOptions; withContinents: boolean }) {
  const { t } = useLanguage();
  return (
    <Select aria-label={t("wcax.rank.scope")} className="min-w-0 sm:w-auto" value={value} onChange={event => onChange(event.target.value)}>
      <option value="world">🌐 {t("wcax.rank.world")}</option>
      {withContinents
        ? options.continents.map(item => (
            <option key={item.id} value={item.id}>
              🗺️ {t(`records.continent.${item.id}`)}
            </option>
          ))
        : null}
      {options.countries.map(item => (
        <option key={item.iso2} value={item.iso2}>
          {flagEmoji(item.iso2)} {item.name}
        </option>
      ))}
    </Select>
  );
}

function EventSelect({ value, onChange, allowAll }: { value: string; onChange: (value: string) => void; allowAll: boolean }) {
  const { language, t } = useLanguage();
  return (
    <Select aria-label={t("wcax.event")} className="min-w-0 sm:w-auto" value={value} onChange={event => onChange(event.target.value)}>
      {allowAll ? <option value="">{t("wcax.filter.allEvents")}</option> : null}
      {EXPORT_EVENT_IDS.map(id => (
        <option key={id} value={id}>
          {wcaEventName(id, language)}
        </option>
      ))}
    </Select>
  );
}

function TypeToggle({ value, onChange }: { value: ExportRankType; onChange: (value: ExportRankType) => void }) {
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

function TagSelect({ value, onChange }: { value: TagFilter; onChange: (value: TagFilter) => void }) {
  const { t } = useLanguage();
  return (
    <Select aria-label={t("records.recent.filter")} className="min-w-0 sm:w-auto" value={value} onChange={event => onChange(event.target.value as TagFilter)}>
      <option value="ALL">{t("wcax.filter.allTags")}</option>
      {(["WR", "CR", "NR"] as const).map(tag => (
        <option key={tag} value={tag}>
          {t(`records.tag.${tag}`)}
        </option>
      ))}
    </Select>
  );
}

function ViewSelect({ value, onChange }: { value: RankingView; onChange: (value: RankingView) => void }) {
  const { t } = useLanguage();
  return (
    <Select aria-label={t("wcax.view.label")} className="min-w-0 font-semibold sm:w-auto" value={value} onChange={event => onChange(event.target.value as RankingView)}>
      {RANKING_VIEWS.map(view => (
        <option key={view} value={view}>
          {t(`wcax.view.${view}`)}
        </option>
      ))}
    </Select>
  );
}

/**
 * Search + filters of the rankings tab in one bar (same look as the calendar filters).
 * Desktop shows every control the current view needs; phone keeps the search and moves the rest into a sheet.
 */
export function RankingsFilters({
  state,
  scopeOptions,
  onChange,
  onReset,
}: {
  state: RankingsFilterState;
  scopeOptions: ScopeOptions;
  onChange: (patch: Partial<RankingsFilterState>) => void;
  onReset: () => void;
}) {
  const { language, t } = useLanguage();
  const phone = useMediaQuery(PHONE_QUERY);
  const [sheetOpen, setSheetOpen] = useState(false);
  const show = controlsFor(state.view);
  const scopeValue = !show.continents && state.scope.startsWith("_") ? "world" : state.scope;
  const eventValue = show.type ? state.eventId : state.recordsEventId;
  const setEvent = (value: string) => onChange(show.type ? { eventId: value } : { recordsEventId: value });

  const controls: Array<{ key: string; label: string; node: ReactNode }> = [];
  if (show.scope)
    controls.push({ key: "scope", label: t("wcax.rank.scope"), node: <ScopeSelect value={scopeValue} onChange={scope => onChange({ scope })} options={scopeOptions} withContinents={show.continents} /> });
  if (show.event) controls.push({ key: "event", label: t("wcax.event"), node: <EventSelect value={eventValue} onChange={setEvent} allowAll={!show.type} /> });
  if (show.tag) controls.push({ key: "tag", label: t("records.recent.filter"), node: <TagSelect value={state.tag} onChange={tag => onChange({ tag })} /> });
  if (show.type) controls.push({ key: "type", label: t("wcax.rank.type"), node: <TypeToggle value={state.type} onChange={type => onChange({ type })} /> });

  const scopeLabel = (() => {
    if (scopeValue === "world") return t("wcax.rank.world");
    if (scopeValue.startsWith("_")) return t(`records.continent.${scopeValue}`);
    const country = scopeOptions.countries.find(item => item.iso2 === scopeValue);
    return country ? `${flagEmoji(country.iso2)} ${country.name}` : scopeValue;
  })();
  const summary = [
    t(`wcax.view.${state.view}`),
    show.scope ? scopeLabel : null,
    show.event ? (eventValue ? wcaEventName(eventValue, language) : t("wcax.filter.allEvents")) : null,
    show.tag ? (state.tag === "ALL" ? t("wcax.filter.allTags") : t(`records.tag.${state.tag}`)) : null,
    show.type ? t(state.type === "single" ? "wca.mine.pr.single" : "wca.mine.pr.average") : null,
  ].filter(Boolean);

  return (
    <section className="rounded-card bg-surface p-3" aria-label={t("wcax.filter.title")}>
      <div className="flex items-center gap-2 sm:flex-wrap">
        <div className="relative min-w-0 flex-1 sm:min-w-56">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-muted" aria-hidden="true" />
          <input
            id="wca-rankings-search"
            type="search"
            aria-label={t("wcax.filter.search")}
            className="h-10 w-full min-w-0 rounded-full bg-surface-2 pl-9 pr-3 text-sm text-ink transition-colors placeholder:text-placeholder hover:bg-surface-3 focus:bg-surface-3 focus:outline-none"
            value={state.query}
            maxLength={60}
            placeholder={t(state.view === "records" ? "wcax.filter.searchEvent" : "wcax.filter.search")}
            onChange={event => onChange({ query: event.target.value })}
          />
        </div>
        {phone ? (
          <RoundButton label={t("wcax.filter.title")} icon={<SlidersHorizontal />} aria-haspopup="dialog" onClick={() => setSheetOpen(true)} />
        ) : (
          <>
            <ViewSelect value={state.view} onChange={view => onChange({ view })} />
            {controls.map(control => (
              <div key={control.key} className="contents">
                {control.node}
              </div>
            ))}
            <Button type="button" variant="link" size="plain" className="w-fit px-1.5 py-1.5 text-xs" onClick={onReset}>
              {t("wca.resetFilters")}
            </Button>
          </>
        )}
      </div>
      {phone ? (
        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          className="mt-2 flex w-full flex-wrap items-center gap-1.5 px-1 text-left text-xs text-muted"
          aria-label={t("wcax.filter.title")}
        >
          {summary.map((item, index) => (
            <span key={index} className={index === 0 ? "rounded-full bg-primary-soft px-2.5 py-1 font-semibold text-primary" : "rounded-full bg-surface-2 px-2.5 py-1 font-medium text-ink"}>
              {item}
            </span>
          ))}
        </button>
      ) : null}
      <OptionsSheet open={sheetOpen} onOpenChange={setSheetOpen} title={t("wcax.filter.title")}>
        <OptionsGroup title={t("wcax.view.label")}>
          <ViewSelect value={state.view} onChange={view => onChange({ view })} />
        </OptionsGroup>
        {controls.map(control => (
          <OptionsGroup key={control.key} title={control.label}>
            {control.node}
          </OptionsGroup>
        ))}
        <Button
          type="button"
          variant="secondary"
          size="md"
          onClick={() => {
            onReset();
            setSheetOpen(false);
          }}
        >
          {t("wca.resetFilters")}
        </Button>
      </OptionsSheet>
    </section>
  );
}
