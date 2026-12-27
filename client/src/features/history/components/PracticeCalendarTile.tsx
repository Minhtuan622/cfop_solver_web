import { useId, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
import { practiceCalendar, type PracticeDay } from "../lib/practiceCalendar";

const LEVEL_CLASS: Record<PracticeDay["level"], string> = {
  0: "bg-surface-3",
  1: "bg-primary/25",
  2: "bg-primary/50",
  3: "bg-primary/75",
  4: "bg-primary",
};

function shortDate(time: number) {
  const date = new Date(time);
  return `${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")}`;
}

/** Lịch luyện tập 26 tuần gần nhất, tính ngay trên máy từ các lượt giải đang lọc. */
export function PracticeCalendarTile({ createdAt, className, onShowDay }: { createdAt: readonly number[]; className?: string; onShowDay?: (dayKey: string) => void }) {
  const { t } = useLanguage();
  const calendar = useMemo(() => practiceCalendar(createdAt), [createdAt]);
  const summary = t("history.calendar.summary", { days: calendar.activeDays, solves: calendar.total });
  const busiest = calendar.busiest && calendar.busiest.count > 1 ? calendar.busiest : null;
  // Điện thoại không có tooltip khi di chuột: chạm vào ô thì dòng dưới lưới ghi ngày đó giải bao nhiêu lượt.
  const [picked, setPicked] = useState<string | null>(null);
  const days = calendar.weeks.flat().filter(day => !day.future);
  const pickedDay = picked ? days.find(day => day.key === picked) ?? null : null;
  const dateInputId = useId();
  return (
    <section aria-label={t("history.calendar.title")} className={cn("min-w-0 rounded-card bg-surface p-5 sm:p-6", className)}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p data-tile-title className="m-0 text-xs font-semibold text-muted">{t("history.calendar.title")}</p>
        <p className="m-0 text-xs text-muted">
          {t("history.calendar.runs", { current: calendar.currentRun, longest: calendar.longestRun })}
        </p>
      </div>
      <p className="m-0 mt-1 text-sm text-ink">
        {summary}
        {busiest ? <span className="text-muted">{" · "}{t("history.calendar.busiest", { date: shortDate(busiest.time), count: busiest.count })}</span> : null}
      </p>
      <div
        className="mt-4 flex gap-0.5"
        role="img"
        aria-label={summary}
        onClick={event => {
          const key = (event.target as HTMLElement).dataset.day;
          if (key) setPicked(current => (current === key ? null : key));
        }}
      >
        {calendar.weeks.map(week => (
          <div key={week[0].key} className="flex min-w-0 flex-1 flex-col gap-0.5">
            {week.map(day => (
              <span
                key={day.key}
                data-day={day.future ? undefined : day.key}
                title={day.future ? undefined : t("history.calendar.cell", { date: shortDate(day.time), count: day.count })}
                className={cn("block aspect-square w-full rounded-sm", day.future ? "bg-transparent" : LEVEL_CLASS[day.level], day.key === pickedDay?.key && "ring-2 ring-ink")}
              />
            ))}
          </div>
        ))}
      </div>
      <div className="mt-4 min-w-0">
        <label htmlFor={dateInputId} className="mb-1 block text-xs font-semibold text-muted">{t("history.calendar.chooseDay")}</label>
        <select
          id={dateInputId}
          className="min-h-11 w-full min-w-0 max-w-full rounded-panel bg-surface-2 px-3 text-sm text-ink focus-visible:ring-4 focus-visible:ring-primary/20"
          value={pickedDay?.key ?? ""}
          onChange={event => setPicked(event.target.value || null)}
        >
          <option value="">{t("history.calendar.choosePlaceholder")}</option>
          {days.slice().reverse().map(day => (
            <option key={day.key} value={day.key}>{t("history.calendar.cell", { date: day.key, count: day.count })}</option>
          ))}
        </select>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
        <span aria-live="polite" className={cn("flex flex-wrap items-center gap-x-3 gap-y-1", pickedDay ? "font-semibold text-ink" : "max-sm:hidden")}>
          {pickedDay ? t("history.calendar.cell", { date: shortDate(pickedDay.time), count: pickedDay.count }) : t("history.calendar.tapHint")}
          {pickedDay && pickedDay.count > 0 && onShowDay ? (
            <Button variant="soft" size="sm" className="min-h-11" type="button" onClick={() => onShowDay(pickedDay.key)}>
              {t("history.calendar.showDay")}
            </Button>
          ) : null}
        </span>
        <span className="flex items-center gap-1.5" aria-hidden="true">
        <span>{t("history.calendar.less")}</span>
        {([0, 1, 2, 3, 4] as const).map(level => (
          <span key={level} className={cn("block h-3 w-3 rounded-sm", LEVEL_CLASS[level])} />
        ))}
        <span>{t("history.calendar.more")}</span>
        </span>
      </div>
    </section>
  );
}
