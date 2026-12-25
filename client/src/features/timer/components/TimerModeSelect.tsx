import { Select } from "@/components/ui/Select";
import { useLanguage } from "@/contexts/LanguageContext";
import { timerEventLabel, type TimerEventId } from "@/lib/timerEvents";
import { cn } from "@/lib/utils";

/** Các cụm trong ô chọn khối; mỗi cụm là một lưới ba cột. */
const GROUPS: { id: string; events: TimerEventId[] }[] = [
  { id: "nxn", events: ["222", "333", "444", "555", "666", "777"] },
  { id: "three", events: ["333oh", "333fm", "333mbf"] },
  { id: "bld", events: ["333bf", "444bf", "555bf"] },
  { id: "other", events: ["pyram", "skewb", "minx", "fto", "sq1", "clock"] },
];

/** Giá trị của mục "Relay": bộ relay cụ thể chọn ở ô bên cạnh. */
export const RELAY_OPTION = "relay";

/** Ô chọn ở đầu trang Bấm giờ: từng khối, hoặc Relay. */
export function TimerModeSelect({
  value,
  onChange,
  suffix,
}: {
  value: TimerEventId | typeof RELAY_OPTION;
  onChange: (value: string) => void;
  /** Tên phiên đang dùng, hiện kèm khối đang chọn khi điện thoại ẩn ô chọn phiên. */
  suffix?: string;
}) {
  const { language, t } = useLanguage();
  return (
    <label className={cn("min-w-0 sm:w-40 sm:flex-none", value === RELAY_OPTION ? "flex-none" : "flex-1")}>
      <span className="sr-only">{t("timer.puzzle")}</span>
      <Select
        className="rounded-full px-3.5 py-2"
        buttonClassName="whitespace-nowrap"
        value={value}
        onChange={event => onChange(event.target.value)}
      >
        {GROUPS.map(group => (
          <optgroup key={group.id} label={group.id}>
            {group.events.map(id => (
              <option key={id} value={id}>
                {timerEventLabel(id, language)}
                {suffix && id === value ? ` · ${suffix}` : null}
              </option>
            ))}
          </optgroup>
        ))}
        <optgroup label={RELAY_OPTION}>
          <option value={RELAY_OPTION}>Relay</option>
        </optgroup>
      </Select>
    </label>
  );
}
