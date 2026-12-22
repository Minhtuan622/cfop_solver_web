import { localeOf } from "@/lib/locale";
import { Sparkles, TimerReset } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import type { WeeklyReviewDay } from "../lib/lastLayerStudy";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
import { IconButton } from "@/components/ui/StudioUI";
import { cn } from "@/lib/utils";
import { useState } from "react";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { reviewStreak } from "@/features/case-study/reviewStreak";
import { DAILY_GOAL_CHOICES } from "@/features/case-study/dailyGoal";

export type StudySchedulePanelProps = {
  schedule: WeeklyReviewDay[];
  totalDue: number;
  weakCaseCount: number;
  onReviewWeakest: () => void;
  celebration: boolean;
  onDismissCelebration: () => void;
  dailyGoal: number;
  onDailyGoalChange: (goal: number) => void;
  /** Tên case theo khoá; null nếu case không thuộc bộ đang mở. */
  caseName: (key: string) => string | null;
  onPickCase: (key: string) => void;
};

export function StudySchedulePanel({
  schedule,
  totalDue,
  weakCaseCount,
  onReviewWeakest,
  celebration,
  onDismissCelebration,
  dailyGoal,
  onDailyGoalChange,
  caseName,
  onPickCase,
}: StudySchedulePanelProps) {
  const { language, t } = useLanguage();
  const [openDay, setOpenDay] = useState<number | null>(null);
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
            <span className="inline-flex items-center rounded-full bg-surface-3 px-2.5 py-1 text-xs font-semibold text-ink">
              {totalDue} {t("study.due")}
            </span>
          )}
          {streak > 1 ? (
            <span className="inline-flex items-center rounded-full bg-success-soft px-2.5 py-1 text-xs font-semibold text-success">
              {t("study.streak", { days: streak })}
            </span>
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
              const weekday = day.date
                .toLocaleDateString(locale, { weekday: "short" })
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

        {openCases.length ? (
          <ul className="m-0 mt-3 flex list-none flex-wrap gap-2 p-0 lg:col-span-2 lg:mt-0">
            {openCases.map(item => (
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

        {celebration ? (
          <div className="mt-4 flex items-center gap-2 rounded-panel bg-success-soft px-4 py-3 text-sm text-ink lg:col-span-2 lg:mt-0">
            <Sparkles className="text-base text-success" />
            <span className="grow">{t("study.goalComplete")}</span>
            <IconButton
              className="ml-auto h-8 w-8 shrink-0 text-muted hover:bg-surface-3 hover:text-ink"
              label={t("study.dismiss")}
              icon={"✕"}
              onClick={onDismissCelebration}
            />
          </div>
        ) : null}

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
