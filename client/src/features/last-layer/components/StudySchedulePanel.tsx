import { formatDate, localeOf } from "@/lib/locale";
import { TimerReset } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import type { WeeklyReviewDay } from "../lib/lastLayerStudy";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { cn } from "@/lib/utils";
import { useState } from "react";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { reviewStreak } from "@/features/case-study/reviewStreak";
import { DAILY_GOAL_CHOICES } from "@/features/case-study/dailyGoal";
import { Badge } from "@/components/ui/Badge";

export type StudySchedulePanelProps = {
  schedule: WeeklyReviewDay[];
  totalDue: number;
  weakCaseCount: number;
  onReviewWeakest: () => void;
  dailyGoal: number;
  onDailyGoalChange: (goal: number) => void;
  /** Tên case theo khoá; null nếu case không thuộc bộ đang mở. */
  caseName: (key: string) => string | null;
  onPickCase: (key: string) => void;
};

/** Một ngày dồn cả trăm case thì chỉ bày chừng này, còn lại bấm mới mở. */
const DAY_CASES_SHOWN = 12;

export function StudySchedulePanel({
  schedule,
  totalDue,
  weakCaseCount,
  onReviewWeakest,
  dailyGoal,
  onDailyGoalChange,
  caseName,
  onPickCase,
}: StudySchedulePanelProps) {
  const { language, t } = useLanguage();
  const [openDay, setOpenDay] = useState<number | null>(null);
  const [expandedDay, setExpandedDay] = useState<number | null>(null);
  const overdue = schedule[0]?.overdueCount ?? 0;
  const openCases = (openDay === null ? [] : (schedule[openDay]?.dueKeys ?? []))
    .map(key => ({ key, name: caseName(key) }))
    .filter(
      (item): item is { key: string; name: string } => item.name !== null
    );
  const streak = reviewStreak();
  // Mục tiêu mặc định (12) không nằm trong danh sách, vẫn phải hiện được trong ô chọn.
  const goalChoices = [...new Set([...DAILY_GOAL_CHOICES, dailyGoal])].sort((a, b) => a - b);
  const phone = useMediaQuery(
    "(max-width: 639px), (orientation: landscape) and (max-height: 540px) and (pointer: coarse)"
  );
  const locale = localeOf(language);

  return (
    <aside
      className="rounded-card bg-surface"
      aria-label={t("study.scheduleLabel")}
    >
      <div className="p-5 sm:p-6 lg:grid lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-x-6 lg:gap-y-4">
        <div className="flex items-start justify-between gap-4 lg:justify-start lg:gap-3">
          <div className={cn(phone && "hidden")}>
            <p className="mb-1 text-sm font-semibold text-muted">
              {t("study.scheduleLabel")}
            </p>
            <h2 className="text-base font-semibold tracking-tight text-ink">
              {t("study.next7Days")}
            </h2>
          </div>
          {phone ? null : (
            <Badge tone="strong">
              {totalDue} {t("study.due")}
            </Badge>
          )}
          {streak > 1 ? (
            <Badge tone="success">
              {t("study.streak", { days: streak })}
            </Badge>
          ) : null}
        </div>

        {totalDue === 0 ? (
          <p className="mb-0 mt-3 text-sm text-muted lg:col-span-2 lg:mt-0">
            {t("study.nothingDue")}
          </p>
        ) : (
          <div
            className="mt-4 grid grid-cols-4 gap-1 sm:grid-cols-7 lg:col-span-2 lg:mt-0 lg:gap-2"
            role="list"
            aria-label={t("study.next7Days")}
          >
            {schedule.map((day, index) => {
              const weekday = formatDate(day.date, locale, { weekday: "short" })
                .replace(".", "");
              return (
                <div key={day.date.toISOString()} role="listitem">
                  <button
                    type="button"
                    aria-expanded={openDay === index}
                    disabled={!day.dueCount}
                    onClick={() =>
                      setOpenDay(current => (current === index ? null : index))
                    }
                    className={cn(
                      "block w-full rounded-xl px-1.5 py-2 text-center text-sm focus-visible:ring-4 focus-visible:ring-primary/20",
                      day.isToday
                        ? "bg-primary font-semibold text-on-primary"
                        : openDay === index
                          ? "bg-surface-3 text-ink"
                          : "bg-surface text-ink enabled:hover:bg-surface-2"
                    )}
                  >
                    <span
                      className={cn(
                        "block text-xs",
                        day.isToday ? "text-on-primary/90" : "text-muted"
                      )}
                    >
                      {weekday}
                    </span>
                    <b className="block text-base">{day.date.getDate()}</b>
                    <strong
                      className={cn(
                        "block text-sm tabular-nums",
                        day.isToday
                          ? "text-on-primary"
                          : day.dueCount > 0
                            ? "text-primary"
                            : "text-muted"
                      )}
                    >
                      {day.dueCount}
                    </strong>
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {overdue > 0 ? (
          <p className="m-0 mt-3 text-sm text-muted lg:col-span-2 lg:mt-0">
            {t("study.schedule.overdueNote", { count: overdue, goal: dailyGoal })}
          </p>
        ) : null}

        {openCases.length ? (
          <ul className="m-0 mt-3 flex list-none flex-wrap gap-2 p-0 lg:col-span-2 lg:mt-0">
            {(expandedDay === openDay ? openCases : openCases.slice(0, DAY_CASES_SHOWN)).map(item => (
              <li key={item.key}>
                <Button
                  type="button"
                  variant="soft"
                  size="sm"
                  onClick={() => onPickCase(item.key)}
                >
                  {item.name}
                </Button>
              </li>
            ))}
            {openCases.length > DAY_CASES_SHOWN && expandedDay !== openDay ? (
              <li>
                <Button type="button" variant="secondary" size="sm" onClick={() => setExpandedDay(openDay)}>
                  {t("study.schedule.showMore", { count: openCases.length - DAY_CASES_SHOWN })}
                </Button>
              </li>
            ) : null}
          </ul>
        ) : null}

        <div className="flex items-center justify-between gap-3 text-sm text-muted max-lg:mt-4 lg:col-span-2 lg:justify-start">
          <span>{t("study.dailyGoalPick")}</span>
          <Select
            aria-label={t("study.dailyGoalPick")}
            className="w-24"
            value={String(dailyGoal)}
            onChange={event => onDailyGoalChange(Number(event.target.value))}
          >
            {goalChoices.map(goal => (
              <option key={goal} value={goal}>
                {goal}
              </option>
            ))}
          </Select>
        </div>

        {weakCaseCount ? (
          <div className="mt-6 lg:col-start-2 lg:row-start-1 lg:mt-0">
            <p className="mb-2 text-sm text-muted lg:hidden">
              {t("study.weakCases")}
            </p>
            <Button
              type="button"
              variant="secondary"
              size="plain"
              className="w-full px-4 py-2 text-sm lg:w-auto"
              onClick={onReviewWeakest}
            >
              <TimerReset className="text-base" />
              {t("study.weakest")}
            </Button>
          </div>
        ) : null}
      </div>
    </aside>
  );
}
