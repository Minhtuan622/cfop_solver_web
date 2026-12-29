import { formatDate, localeOf } from "@/lib/locale";
import { Calendar3 } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import type { WcaCountry } from "../lib/wcaCalendar";
import { Button } from "@/components/ui/Button";
import { Dropdown, DropdownItem, MENU_ITEM_CLASS } from "@/components/ui/Dropdown";
import { Select } from "@/components/ui/Select";
import { SearchFilterBar } from "@/components/common/SearchFilterBar";
import { OptionsGroup } from "@/components/common/OptionsSheet";

export type WcaCalendarFiltersProps = {
  year: number;
  month: number;
  countryIso2: string;
  countries: WcaCountry[];
  countriesLoading: boolean;
  query: string;
  onYearChange: (value: number) => void;
  onMonthChange: (value: number) => void;
  onCountryChange: (value: string) => void;
  onQueryChange: (value: string) => void;
  onReset?: () => void;
};

export function WcaCalendarFilters({
  year,
  month,
  countryIso2,
  countries,
  countriesLoading,
  query,
  onYearChange,
  onMonthChange,
  onCountryChange,
  onQueryChange,
  onReset,
}: WcaCalendarFiltersProps) {
  const { language, t } = useLanguage();
  const currentYear = new Date().getFullYear();
  const years = [
    currentYear - 1,
    currentYear,
    currentYear + 1,
    currentYear + 2,
  ];
  const monthNames = Array.from({ length: 12 }, (_, index) =>
    formatDate(new Date(2000, index, 1), localeOf(language), { month: "long" })
  );

  const jumpTo = (nextYear: number, nextMonth: number) => {
    onYearChange(nextYear);
    onMonthChange(nextMonth);
  };

  const activeCount = [countryIso2 !== "VN", Boolean(query), year !== currentYear || month !== new Date().getMonth() + 1].filter(Boolean).length;
  const countryName = countryIso2 ? (countries.find(country => country.iso2 === countryIso2)?.name ?? countryIso2) : t("wca.allCountries");
  const summary = `${month === 0 ? t("wca.allMonths") : monthNames[month - 1]} ${year} · ${countryName}`;

  return (
    <SearchFilterBar
      className="mt-4"
      query={query}
      onQueryChange={onQueryChange}
      inputId="wca-search"
      searchLabel={t("wca.search")}
      placeholder={t("wca.searchPlaceholder")}
      filtersLabel={t("wca.filters")}
      activeCount={activeCount}
      onReset={onReset}
      resetLabel={t("wca.resetFilters")}
      summary={summary}
      sheetContent={
        <>
          <OptionsGroup title={t("wca.quickPeriods")}>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="soft" size="sm" onClick={() => { jumpTo(currentYear, new Date().getMonth() + 1); }}>
                {t("wca.thisMonth")}
              </Button>
              <Button
                type="button"
                variant="soft"
                size="sm"
                onClick={() => {
                  const next = new Date();
                  next.setMonth(next.getMonth() + 1);
                  jumpTo(next.getFullYear(), next.getMonth() + 1);
                }}
              >
                {t("wca.nextMonth")}
              </Button>
              <Button type="button" variant="soft" size="sm" onClick={() => { jumpTo(currentYear, 0); }}>
                {t("wca.thisYear")}
              </Button>
            </div>
          </OptionsGroup>
          <OptionsGroup title={t("wca.year")}>
            <Select aria-label={t("wca.year")} value={String(year)} onChange={event => onYearChange(Number(event.target.value))}>
              {years.map(value => (
                <option key={value} value={String(value)}>{value}</option>
              ))}
            </Select>
          </OptionsGroup>
          <OptionsGroup title={t("wca.month")}>
            <Select aria-label={t("wca.month")} value={String(month)} onChange={event => onMonthChange(Number(event.target.value))}>
              <option value={0}>{t("wca.allMonths")}</option>
              {monthNames.map((name, index) => (
                <option key={index + 1} value={String(index + 1)}>{name}</option>
              ))}
            </Select>
          </OptionsGroup>
          <OptionsGroup title={t("wca.country")}>
            <Select aria-label={t("wca.country")} value={countryIso2} onChange={event => onCountryChange(event.target.value)} disabled={countriesLoading}>
              <option value="">{countriesLoading ? t("wca.countriesLoading") : t("wca.allCountries")}</option>
              {countries.map(country => (
                <option key={country.iso2} value={country.iso2}>{country.name}</option>
              ))}
            </Select>
          </OptionsGroup>
        </>
      }
    >
        <Select
          id="wca-year"
          aria-label={t("wca.year")}
          className="min-w-0 sm:w-auto"
          value={String(year)}
          onChange={event => onYearChange(Number(event.target.value))}
        >
          {years.map(value => (
            <option key={value} value={String(value)}>
              {value}
            </option>
          ))}
        </Select>

        <Select
          id="wca-month"
          aria-label={t("wca.month")}
          className="min-w-0 sm:w-auto"
          value={String(month)}
          onChange={event => onMonthChange(Number(event.target.value))}
        >
          <option value={0}>{t("wca.allMonths")}</option>
          {monthNames.map((name, index) => (
            <option key={index + 1} value={String(index + 1)}>
              {name}
            </option>
          ))}
        </Select>

        <Select
          id="wca-country"
          aria-label={t("wca.country")}
          className="min-w-0 sm:w-auto"
          value={countryIso2}
          onChange={event => onCountryChange(event.target.value)}
          disabled={countriesLoading}
        >
          <option value="">
            {countriesLoading
              ? t("wca.countriesLoading")
              : t("wca.allCountries")}
          </option>
          {countries.map(country => (
            <option key={country.iso2} value={country.iso2}>
              {country.name}
            </option>
          ))}
        </Select>

        <Dropdown
          id="wca-quick-periods"
          align="start"
          variant="soft"
          label={t("wca.quickPeriods")}
          title={t("wca.quickPeriods")}
          menuLabel={t("wca.quickPeriods")}
          buttonClassName="h-10 w-full justify-center px-3 py-0 text-xs font-semibold sm:w-auto"
          button={
            <>
              <Calendar3 className="text-sm" />
              <span>{t("wca.quickPeriods")}</span>
            </>
          }
        >
          <DropdownItem asChild>
            <button
              type="button"
              className={MENU_ITEM_CLASS}
              onClick={() => jumpTo(currentYear, new Date().getMonth() + 1)}
            >
              {t("wca.thisMonth")}
            </button>
          </DropdownItem>
          <DropdownItem asChild>
            <button
              type="button"
              className={MENU_ITEM_CLASS}
              onClick={() => {
                const next = new Date();
                next.setMonth(next.getMonth() + 1);
                jumpTo(next.getFullYear(), next.getMonth() + 1);
              }}
            >
              {t("wca.nextMonth")}
            </button>
          </DropdownItem>
          <DropdownItem asChild>
            <button
              type="button"
              className={MENU_ITEM_CLASS}
              onClick={() => jumpTo(currentYear, 0)}
            >
              {t("wca.thisYear")}
            </button>
          </DropdownItem>
        </Dropdown>

    </SearchFilterBar>
  );
}
