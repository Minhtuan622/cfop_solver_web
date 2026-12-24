import { Select } from "@/components/ui/Select";
import { useLanguage } from "@/contexts/LanguageContext";
import { TIMER_EVENTS, timerEventLabel, type TimerEventId } from "@/lib/timerEvents";
import { RELAY_SETS, type RelayId } from "../lib/relay";

/** Ô chọn ở đầu trang Bấm giờ: từng khối, còn các bộ relay nằm ngay sau 7×7. */
export function TimerModeSelect({
  value,
  onChange,
  suffix,
}: {
  value: TimerEventId | RelayId;
  onChange: (value: string) => void;
  /** Tên phiên đang dùng, hiện kèm khối đang chọn khi điện thoại ẩn ô chọn phiên. */
  suffix?: string;
}) {
  const { language, t } = useLanguage();
  return (
    <label className="min-w-0 flex-1 sm:w-40 sm:flex-none">
      <span className="sr-only">{t("timer.puzzle")}</span>
      <Select
        className="rounded-full px-3.5 py-2"
        buttonClassName="whitespace-nowrap"
        value={value}
        onChange={event => onChange(event.target.value)}
      >
        {TIMER_EVENTS.flatMap(event => {
          const option = (
            <option key={event.id} value={event.id}>
              {timerEventLabel(event.id, language)}
              {suffix && event.id === value ? ` · ${suffix}` : null}
            </option>
          );
          return event.id === "777"
            ? [option, ...RELAY_SETS.map(set => <option key={set.id} value={set.id}>{set.label}</option>)]
            : [option];
        })}
      </Select>
    </label>
  );
}
