import { useMemo } from "react";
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
export function PracticeCalendarTile({ createdAt, className }: { createdAt: readonly number[]; className?: string }) {
  const { t } = useLanguage();
  const calendar = useMemo(() => practiceCalendar(createdAt), [createdAt]);
  const summary = t("history.calendar.summary", { days: calendar.activeDays, solves: calendar.total });
  return (
    <section aria-label={t("history.calendar.title")} className={cn("min-w-0 rounded-card bg-surface p-5 sm:p-6", className)}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className="m-0 text-xs font-semibold text-muted">{t("history.calendar.title")}</p>
        <p className="m-0 text-xs text-muted">
          {t("history.calendar.runs", { current: calendar.currentRun, longest: calendar.longestRun })}
        </p>
      </div>
      <p className="m-0 mt-1 text-sm text-ink">{summary}</p>
      <div className="mt-4 flex gap-0.5" role="img" aria-label={summary}>
        {calendar.weeks.map(week => (
          <div key={week[0].key} className="flex min-w-0 flex-1 flex-col gap-0.5">
            {week.map(day => (
              <span
                key={day.key}
                title={day.future ? undefined : t("history.calendar.cell", { date: shortDate(day.time), count: day.count })}
                className={cn("block aspect-square w-full rounded-sm", day.future ? "bg-transparent" : LEVEL_CLASS[day.level])}
              />
            ))}
          </div>
        ))}
      </div>
      <div className="mt-3 flex items-center justify-end gap-1.5 text-xs text-muted" aria-hidden="true">
        <span>{t("history.calendar.less")}</span>
        {([0, 1, 2, 3, 4] as const).map(level => (
          <span key={level} className={cn("block h-3 w-3 rounded-sm", LEVEL_CLASS[level])} />
        ))}
        <span>{t("history.calendar.more")}</span>
      </div>
    </section>
  );
}
