import { Select } from "@/components/ui/Select";
import { useLanguage } from "@/contexts/LanguageContext";
import { timerEventLabel, type TimerEventId } from "@/lib/timerEvents";
import { cn } from "@/lib/utils";

/** Các cụm trong ô chọn khối; mỗi cụm là một lưới ba cột. */
const GROUPS: { id: string; puzzles: TimerEventId[] }[] = [
  { id: "nxn", puzzles: ["222", "333", "444", "555", "666", "777"] },
  { id: "other", puzzles: ["pyram", "skewb", "minx", "fto", "sq1", "clock"] },
];

/** Khối có nhiều nội dung thi: chọn khối trước, rồi chọn kiểu giải ở ô bên cạnh. */
const VARIANTS: Partial<Record<TimerEventId, { id: TimerEventId; short?: string }[]>> = {
  "333": [{ id: "333" }, { id: "333oh", short: "OH" }, { id: "333bf", short: "BLD" }, { id: "333fm", short: "FMC" }, { id: "333mbf", short: "MBLD" }],
  "444": [{ id: "444" }, { id: "444bf", short: "BLD" }],
  "555": [{ id: "555" }, { id: "555bf", short: "BLD" }],
};

function puzzleOf(eventId: TimerEventId) {
  const entry = Object.entries(VARIANTS).find(([, variants]) => variants.some(variant => variant.id === eventId));
  return (entry?.[0] as TimerEventId | undefined) ?? eventId;
}

/** Giá trị của mục "Relay": bộ relay cụ thể chọn ở ô bên cạnh. */
export const RELAY_OPTION = "relay";

/** Ô chọn ở đầu trang Bấm giờ: khối (hoặc Relay), kèm ô kiểu giải nếu khối đó có nhiều kiểu. */
export function TimerModeSelect({
  value,
  onChange,
  suffix,
}: {
  value: TimerEventId | typeof RELAY_OPTION;
  onChange: (value: string) => void;
  /** Tên phiên đang dùng, hiện kèm mục đang chọn khi điện thoại ẩn ô chọn phiên. */
  suffix?: string;
}) {
  const { language, t } = useLanguage();
  const puzzle = value === RELAY_OPTION ? RELAY_OPTION : puzzleOf(value);
  const variants = value === RELAY_OPTION ? undefined : VARIANTS[puzzleOf(value)];
  const buttonClassName = "whitespace-nowrap max-sm:!gap-1 max-sm:!px-2.5 [&>span:first-child]:min-w-0 [&>span:first-child]:truncate";
  return (
    <>
      <label className={cn("min-w-0 sm:w-40 sm:flex-none", variants || value === RELAY_OPTION ? "flex-none" : "flex-1")}>
        <span className="sr-only">{t("timer.puzzle")}</span>
        <Select
          className="rounded-full py-2 sm:px-3.5"
          buttonClassName={buttonClassName}
          value={puzzle}
          onChange={event => onChange(event.target.value)}
        >
          {GROUPS.map(group => (
            <optgroup key={group.id} label={group.id}>
              {group.puzzles.map(id => (
                <option key={id} value={id}>
                  {timerEventLabel(id, language)}
                  {suffix && !variants && id === value ? ` · ${suffix}` : null}
                </option>
              ))}
            </optgroup>
          ))}
          <optgroup label={RELAY_OPTION}>
            <option value={RELAY_OPTION}>Relay</option>
          </optgroup>
        </Select>
      </label>
      {variants ? (
        <label className="min-w-0 flex-1 sm:w-32 sm:flex-none">
          <span className="sr-only">{t("timer.variant")}</span>
          <Select
            className="rounded-full py-2 sm:px-3.5"
            buttonClassName={buttonClassName}
            value={value}
            onChange={event => onChange(event.target.value)}
          >
            {variants.map(variant => (
              <option key={variant.id} value={variant.id}>
                {variant.short ?? t("timer.variantStandard")}
                {suffix && variant.id === value ? ` · ${suffix}` : null}
              </option>
            ))}
          </Select>
        </label>
      ) : null}
    </>
  );
}
