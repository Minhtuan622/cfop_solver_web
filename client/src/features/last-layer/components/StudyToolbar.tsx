import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
import { PillTabs } from "@/components/ui/DesignSystem";
import type { LaneProgressMap } from "../lib/studyLaneProgress";
import {
  STUDY_LANE_GROUPS,
  STUDY_LANE_LABEL_KEYS,
  groupOfLane,
  groupProgress,
  type StudyLane,
} from "../lib/studyLaneGroups";

export type { StudyLane } from "../lib/studyLaneGroups";

export type StudyToolbarProps = {
  lane: StudyLane;
  onLaneChange: (lane: StudyLane) => void;
  reviewedToday: number;
  dailyGoal: number;
  goalPercent: number;
  hint?: string;
  queueCount: number;
  masteredCount: number;
  catalogCount: number;
  progress?: LaneProgressMap;
};

export function StudyToolbar({
  lane,
  onLaneChange,
  reviewedToday,
  dailyGoal,
  goalPercent,
  queueCount,
  masteredCount,
  catalogCount,
  progress = {},
}: StudyToolbarProps) {
  const { t } = useLanguage();

  const activeGroup = groupOfLane(lane);
  const live =
    catalogCount > 0
      ? { lane, progress: { mastered: masteredCount, total: catalogCount } }
      : undefined;

  return (
    <div>
      <div
        className="scroll-fade-x -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-none sm:mx-0 sm:[mask-image:none] sm:grid sm:grid-cols-4 sm:overflow-visible sm:px-0 sm:pb-0"
        role="group"
        aria-label={t("study.groupLabel")}
      >
        {STUDY_LANE_GROUPS.map(group => {
          const active = group.id === activeGroup.id;
          const known = groupProgress(group, progress, live);
          const percent = known?.total
            ? Math.round((known.mastered / known.total) * 100)
            : 0;
          return (
            <button
              key={group.id}
              type="button"
              aria-pressed={active}
              onClick={() => {
                if (!active) onLaneChange(group.lanes[0]!);
              }}
              className={cn(
                "flex shrink-0 flex-col gap-1.5 rounded-full px-4 py-2.5 text-left sm:rounded-panel sm:py-3 sm:w-auto transition-colors focus-visible:ring-4 focus-visible:ring-primary/20",
                active
                  ? "bg-primary-soft text-ink"
                  : "bg-surface text-ink hover:bg-surface-2"
              )}
            >
              <span
                className={cn(
                  "text-sm font-semibold",
                  active && "text-primary"
                )}
              >
                {t(group.labelKey)}
              </span>
              <span className="text-xs tabular-nums text-muted max-sm:hidden">
                {known
                  ? t("study.laneProgress", {
                      mastered: known.mastered,
                      total: known.total,
                    })
                  : t("study.laneNotStarted")}
              </span>
              <span
                className="h-1 w-full overflow-hidden rounded-full bg-surface-3 max-sm:hidden"
                aria-hidden="true"
              >
                <span
                  className="block h-full rounded-full bg-primary"
                  style={{ width: `${percent}%` }}
                />
              </span>
            </button>
          );
        })}
      </div>

      {(
        <PillTabs<StudyLane>
          className="mt-3 max-w-full"
          variant="soft"
          size="sm"
          label={t("study.laneLabel")}
          value={lane}
          onChange={onLaneChange}
          options={activeGroup.lanes.map(id => ({
            value: id,
            label: t(STUDY_LANE_LABEL_KEYS[id]),
          }))}
        />
      )}

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="mb-0 whitespace-nowrap text-sm tabular-nums text-muted">
          <strong className="font-semibold text-ink">
            {reviewedToday}/{dailyGoal}
          </strong>{" "}
          {t("study.inlineToday")}{" "}
          <span aria-hidden="true">·</span>{" "}
          <strong className="font-semibold text-ink">{queueCount}</strong>{" "}
          {t("study.inlineQueue")}
        </p>
        <div
          className="h-1 min-w-24 flex-1 overflow-hidden rounded-full bg-surface-3"
          role="progressbar"
          aria-label={t("study.goalProgress")}
          aria-valuenow={goalPercent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full rounded-full bg-primary"
            style={{ width: `${goalPercent}%` }}
          />
        </div>
      </div>
    </div>
  );
}
