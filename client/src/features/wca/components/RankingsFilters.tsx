import type { ReactNode } from "react";
import { PillTabs } from "@/components/ui/DesignSystem";
import { Select } from "@/components/ui/Select";
import { OptionsGroup } from "@/components/common/OptionsSheet";
import { SearchFilterBar } from "@/components/common/SearchFilterBar";
import { useLanguage } from "@/contexts/LanguageContext";
import { PHONE_FILTER_QUERY } from "@/components/common/SearchFilterBar";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { wcaEventName } from "@/lib/wcaEvents";
import { EXPORT_EVENT_IDS, type ExportRankType } from "../../../../../shared/wcaExport";
import type { TagFilter } from "../lib/recordsView";
import { flagEmoji } from "../lib/wcaCalendar";

export const RANKING_VIEWS = ["top", "records", "recent", "history", "stats"] as const;
export type RankingView = (typeof RANKING_VIEWS)[number];

export const CONTINENT_IDS = ["_Asia", "_Europe", "_North America", "_South America", "_Africa", "_Oceania"] as const;

export type ScopeOptions = {
  countries: ReadonlyArray<{ iso2: string; name: string; continentId?: string }>;
};

/** Splits a scope ("world", a continent id or an ISO2 code) into the values of the continent and country dropdowns. */
export function splitScope(scope: string, countries: ScopeOptions["countries"]): { continent: string; country: string } {
  if (scope === "world") return { continent: "world", country: "" };
  if (scope.startsWith("_")) return { continent: scope, country: "" };
  const continent = countries.find(item => item.iso2 === scope)?.continentId;
  return { continent: continent ?? "world", country: scope };
}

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
    event: view === "top" || view === "history" || view === "records",
    type: view === "top" || view === "history",
    tag: view === "recent",
  };
}

function ScopeSelect({ value, onChange, options }: { value: string; onChange: (value: string) => void; options: ScopeOptions }) {
  const { t } = useLanguage();
  const { continent, country } = splitScope(value, options.countries);
  const inContinent = options.countries.filter(item => item.continentId === continent);
  return (
    <>
      <Select aria-label={t("wcax.rank.continent")} className="min-w-0 sm:w-auto" value={continent} onChange={event => onChange(event.target.value)}>
        <option value="world">🌐 {t("wcax.rank.world")}</option>
        {CONTINENT_IDS.map(id => (
          <option key={id} value={id}>
            {t(`records.continent.${id}`)}
          </option>
        ))}
      </Select>
      {continent !== "world" ? (
        <Select aria-label={t("wcax.rank.country")} className="min-w-0 sm:w-auto" value={country} onChange={event => onChange(event.target.value || continent)}>
          <option value="">{t("wcax.rank.wholeContinent")}</option>
          {inContinent.map(item => (
            <option key={item.iso2} value={item.iso2}>
              {flagEmoji(item.iso2)} {item.name}
            </option>
          ))}
        </Select>
      ) : null}
    </>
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
  activeCount,
  onChange,
  onReset,
}: {
  state: RankingsFilterState;
  scopeOptions: ScopeOptions;
  activeCount: number;
  onChange: (patch: Partial<RankingsFilterState>) => void;
  onReset: () => void;
}) {
  const { language, t } = useLanguage();
  const phone = useMediaQuery(PHONE_FILTER_QUERY);
  const show = controlsFor(state.view);
  const scopeValue = state.scope;
  const eventValue = show.type ? state.eventId : state.recordsEventId;
  const setEvent = (value: string) => onChange(show.type ? { eventId: value } : { recordsEventId: value });

  const controls: Array<{ key: string; label: string; node: ReactNode }> = [];
  if (show.scope)
    controls.push({ key: "scope", label: t("wcax.rank.scope"), node: <ScopeSelect value={scopeValue} onChange={scope => onChange({ scope })} options={scopeOptions} /> });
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
    <div>
      <SearchFilterBar
        query={state.query}
        onQueryChange={query => onChange({ query })}
        inputId="wca-rankings-search"
        maxLength={60}
        searchLabel={t("wcax.filter.search")}
        placeholder={t(state.view === "records" ? "wcax.filter.searchEvent" : "wcax.filter.search")}
        filtersLabel={t("wcax.filter.title")}
        activeCount={activeCount}
        onReset={onReset}
        resetLabel={t("wca.resetFilters")}
        sheetContent={
          <>
            <OptionsGroup title={t("wcax.view.label")}>
              <ViewSelect value={state.view} onChange={view => onChange({ view })} />
            </OptionsGroup>
            {controls.map(control => (
              <OptionsGroup key={control.key} title={control.label}>
                {control.node}
              </OptionsGroup>
            ))}
          </>
        }
      >
        <ViewSelect value={state.view} onChange={view => onChange({ view })} />
        {controls.map(control => (
          <div key={control.key} className="contents">
            {control.node}
          </div>
        ))}
      </SearchFilterBar>
      {phone ? (
        <div className="mt-2 flex flex-wrap items-center gap-1.5 px-1 text-xs" aria-hidden="true">
          {summary.map((item, index) => (
            <span key={index} className={index === 0 ? "rounded-full bg-primary-soft px-2.5 py-1 font-semibold text-primary" : "rounded-full bg-surface-2 px-2.5 py-1 font-medium text-ink"}>
              {item}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}
