import { TIMER_EVENTS, timerEventLabel, type TimerEventId } from "@/lib/timerEvents";
import { useLanguage } from "@/contexts/LanguageContext";
import { PillTabs } from "@/components/ui/DesignSystem";
import { useMediaQuery } from "@/features/play/lib/useMediaQuery";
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
  const phone = useMediaQuery("(max-width: 639px), (orientation: landscape) and (max-height: 540px) and (pointer: coarse)");
  return (
    <div className="flex items-center gap-2 max-sm:w-full max-sm:flex-col max-sm:items-stretch sm:flex-wrap">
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
      <label className="sr-only" htmlFor={`${idPrefix}-event`}>
        {t("competition.filter.eventLabel")}
      </label>
      <Select
        id={`${idPrefix}-event`}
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
    </div>
  );
}
