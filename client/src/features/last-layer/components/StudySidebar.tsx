import type { ReactNode } from "react";
import { Check, Dices } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
import type { LaneProgressMap } from "../lib/studyLaneProgress";
import {
  STUDY_LANE_GROUPS,
  STUDY_LANE_LABEL_KEYS,
  groupOfLane,
  groupProgress,
  type StudyLane,
} from "../lib/studyLaneGroups";

export type StudyView = "train" | "library";

export type StudySidebarProps = {
  view: StudyView;
  onViewChange: (view: StudyView) => void;
  lane: StudyLane;
  onLaneChange: (lane: StudyLane) => void;
  reviewedToday: number;
  dailyGoal: number;
  goalPercent: number;
  queueCount: number;
  masteredCount: number;
  catalogCount: number;
  progress: LaneProgressMap;
  footer?: ReactNode;
};

const itemClass = (active: boolean) =>
  cn(
    "flex min-h-11 w-full items-center gap-3 rounded-panel px-4 py-2.5 text-left text-sm font-semibold transition-colors focus-visible:ring-4 focus-visible:ring-primary/20",
    active ? "bg-surface text-ink" : "text-ink hover:bg-surface-2"
  );

/** Desktop navigation for the study tab: today's goal, "practice today" and every puzzle with its practice types. */
export function StudySidebar({
  view,
  onViewChange,
  lane,
  onLaneChange,
  reviewedToday,
  dailyGoal,
  goalPercent,
  queueCount,
  masteredCount,
  catalogCount,
  progress,
  footer,
}: StudySidebarProps) {
  const { t } = useLanguage();
  const activeGroup = groupOfLane(lane);
  const live = catalogCount > 0 ? { lane, progress: { mastered: masteredCount, total: catalogCount } } : undefined;
  const inLibrary = view === "library";

  return (
    <nav aria-label={t("study.tabLabel")} className="flex flex-col gap-1.5 lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto desk:!static desk:!max-h-none desk:!overflow-visible">
      {inLibrary ? (
        <div className="mb-3 rounded-card bg-surface p-5">
          <p className="mb-1 text-xs text-muted">{t("study.side.today")}</p>
          <p className="mb-0 font-display text-3xl font-semibold tabular-nums text-ink">
            {reviewedToday}
            <span className="ml-1 text-base font-normal text-muted">/ {dailyGoal}</span>
          </p>
          <div
            className="my-3 h-1.5 overflow-hidden rounded-full bg-surface-3"
            role="progressbar"
            aria-label={t("study.goalProgress")}
            aria-valuenow={goalPercent}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div className="h-full rounded-full bg-primary" style={{ width: `${goalPercent}%` }} />
          </div>
          <p className="mb-0 text-xs text-muted">
            <strong className="font-semibold text-ink">{queueCount}</strong> {t("study.inlineQueue")}
          </p>
        </div>
      ) : null}

      <button
        type="button"
        aria-pressed={view === "train"}
        onClick={() => onViewChange("train")}
        className={itemClass(view === "train")}
      >
        <Dices className="text-base text-primary" aria-hidden="true" />
        {t("study.side.practiceToday")}
      </button>

      <p className="mb-0 mt-4 px-4 text-xs text-muted">{t("study.tab.library")}</p>
      <div role="group" aria-label={t("study.groupLabel")} className="flex flex-col gap-1.5">
      {STUDY_LANE_GROUPS.map(group => {
        const active = inLibrary && group.id === activeGroup.id;
        const known = groupProgress(group, progress, live);
        return (
          <div key={group.id}>
            <button
              type="button"
              aria-pressed={active}
              onClick={() => {
                if (!inLibrary) onViewChange("library");
                if (group.id !== activeGroup.id || !inLibrary) onLaneChange(group.id === activeGroup.id ? lane : group.lanes[0]!);
              }}
              className={itemClass(active)}
            >
              <span className="min-w-0 flex-1">{t(group.labelKey)}</span>
              {known ? (
                <span className="text-xs font-normal tabular-nums text-muted">
                  {known.mastered}/{known.total}
                </span>
              ) : null}
            </button>
            {active ? (
              <div className="mb-1 mt-1 flex flex-col gap-0.5 pl-4" role="group" aria-label={t("study.laneLabel")}>
                {group.lanes.map(id => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={lane === id}
                    onClick={() => onLaneChange(id)}
                    className={cn(
                      "flex min-h-9 items-center gap-2 rounded-xl px-4 py-1.5 text-left text-sm transition-colors focus-visible:ring-4 focus-visible:ring-primary/20",
                      lane === id ? "bg-primary-soft font-semibold text-primary" : "text-muted hover:bg-surface-2 hover:text-ink"
                    )}
                  >
                    {lane === id ? <Check className="text-sm" aria-hidden="true" /> : null}
                    {t(STUDY_LANE_LABEL_KEYS[id])}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        );
      })}
      </div>
      {footer ? <div className="mt-3">{footer}</div> : null}
    </nav>
  );
}
