import { TIMER_EVENTS, timerEventLabel, type TimerEventId } from "@/lib/timerEvents";
import { useLanguage } from "@/contexts/LanguageContext";
import { Select } from "@/components/ui/Select";
import { SearchFilterBar } from "@/components/common/SearchFilterBar";

export type CompetitionPeriod = "week" | "month";

type Props = {
  period: CompetitionPeriod;
  onPeriodChange: (period: CompetitionPeriod) => void;
  eventId: TimerEventId | "all";
  onEventChange: (eventId: TimerEventId | "all") => void;
  idPrefix?: string;
};

export function CompetitionLeaderboardFilters({
  period,
  onPeriodChange,
  eventId,
  onEventChange,
  idPrefix = "competition",
}: Props) {
  const { language, t } = useLanguage();
  return (
    <SearchFilterBar
      bare
      collapseOnPhone={false}
      className="max-sm:w-full"
    >
      <Select
        id={`${idPrefix}-period`}
        aria-label={t("competition.filter.periodLabel")}
        className="sm:w-36"
        value={period}
        onChange={event => onPeriodChange(event.target.value as CompetitionPeriod)}
      >
        <option value="week">{t("competition.filter.week")}</option>
        <option value="month">{t("competition.filter.month")}</option>
      </Select>
      <Select
        id={`${idPrefix}-event`}
        aria-label={t("competition.filter.eventLabel")}
        className="sm:w-44"
        value={eventId}
        onChange={event => onEventChange(event.target.value as TimerEventId | "all")}
      >
        <option value="all">{t("competition.filter.allEvents")}</option>
        {TIMER_EVENTS.map(item => (
          <option key={item.id} value={item.id}>
            {timerEventLabel(item.id, language)}
          </option>
        ))}
      </Select>
    </SearchFilterBar>
  );
}
