import { Sparkles, TimerReset } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import type { WeeklyReviewDay } from "../lib/lastLayerStudy";
import { Button } from "@/components/ui/Button";
import { IconButton } from "@/components/ui/StudioUI";
import { cn } from "@/lib/utils";

export type StudySchedulePanelProps = {
  schedule: WeeklyReviewDay[];
  totalDue: number;
  weakCaseCount: number;
  onReviewWeakest: () => void;
  celebration: boolean;
  onDismissCelebration: () => void;
};

export function StudySchedulePanel({
  schedule,
  totalDue,
  weakCaseCount,
  onReviewWeakest,
  celebration,
  onDismissCelebration,
}: StudySchedulePanelProps) {
  const { language, t } = useLanguage();
  const locale = language === "vi" ? "vi-VN" : "en-US";

  return (
    <aside
      className="rounded-card bg-surface"
      aria-label={t("study.scheduleLabel")}
    >
      <div className="p-5 sm:p-6 lg:grid lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center lg:gap-x-6 lg:gap-y-4">
        <div className="flex items-start justify-between gap-4 lg:justify-start lg:gap-3">
          <div>
            <p className="mb-1 text-sm font-semibold text-muted">
              {t("study.scheduleLabel")}
            </p>
            <h2 className="text-base font-semibold tracking-tight text-ink">
              {t("study.next7Days")}
            </h2>
          </div>
          <span className="inline-flex items-center rounded-full bg-surface-3 px-2.5 py-1 text-xs font-semibold text-ink">
            {totalDue} {t("study.due")}
          </span>
        </div>

        <div
          className="mt-4 grid grid-cols-4 gap-1 sm:grid-cols-7 lg:col-span-2 lg:mt-0 lg:gap-2"
          role="list"
          aria-label={t("study.next7Days")}
        >
          {schedule.map(day => {
            const weekday = day.date
              .toLocaleDateString(locale, { weekday: "short" })
              .replace(".", "");
            return (
              <div key={day.date.toISOString()} role="listitem">
                <div
                  className={
                    day.isToday
                      ? "rounded-xl bg-primary px-1.5 py-2 text-center text-sm font-semibold text-on-primary"
                      : "rounded-xl bg-surface px-1.5 py-2 text-center text-sm text-ink"
                  }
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
                </div>
              </div>
            );
          })}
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

        <div className="mt-6 lg:col-start-2 lg:row-start-1 lg:mt-0">
          <p className="mb-2 text-sm text-muted lg:hidden">{t("study.weakCases")}</p>
          <Button
            type="button"
            variant="secondary"
            size="plain"
            className="w-full px-4 py-2 text-sm lg:w-auto"
            onClick={onReviewWeakest}
            disabled={!weakCaseCount}
          >
            <TimerReset className="text-base" />
            {t("study.weakest")}
          </Button>
        </div>
      </div>
    </aside>
  );
}
