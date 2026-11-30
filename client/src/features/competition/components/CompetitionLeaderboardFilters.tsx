import { TIMER_EVENTS, timerEventLabel, type TimerEventId } from "@/lib/timerEvents";
import { useLanguage } from "@/contexts/LanguageContext";
import { PillGroup } from "@/components/ui/DesignSystem";
import { Select } from "@/components/ui/Select";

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
    <div className="flex flex-wrap items-center gap-2">
      <div className="rounded-full bg-surface-2 p-1">
        <PillGroup<CompetitionPeriod>
          value={period}
          onChange={onPeriodChange}
          label={t("competition.filter.periodLabel")}
          options={[
            { value: "week", label: t("competition.filter.week") },
            { value: "month", label: t("competition.filter.month") },
          ]}
        />
      </div>
      <label className="sr-only" htmlFor={`${idPrefix}-event`}>
        {t("competition.filter.eventLabel")}
      </label>
      <Select
        id={`${idPrefix}-event`}
        className="w-44"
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
    </div>
  );
}
