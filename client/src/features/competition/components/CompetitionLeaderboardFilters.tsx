import { TIMER_EVENTS, timerEventLabel, type TimerEventId } from "@/lib/timerEvents";
import { useLanguage } from "@/contexts/LanguageContext";
import { PillTabs } from "@/components/ui/DesignSystem";
import { useMediaQuery } from "@/features/play/lib/useMediaQuery";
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
  const phone = useMediaQuery("(max-width: 639px), (orientation: landscape) and (max-height: 540px) and (pointer: coarse)");
  return (
    <SearchFilterBar
      bare
      collapseOnPhone={false}
      className="max-sm:w-full"
    >
      <PillTabs<CompetitionPeriod>
        variant="soft"
        size="sm"
        fill={phone}
        value={period}
        onChange={onPeriodChange}
        label={t("competition.filter.periodLabel")}
        options={[
          { value: "week", label: t("competition.filter.week") },
          { value: "month", label: t("competition.filter.month") },
        ]}
      />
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
