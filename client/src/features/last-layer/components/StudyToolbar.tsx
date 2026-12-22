import type { ReactNode } from "react";
import {
  ViewPicker,
  viewGroup,
  type ViewGroup,
} from "@/components/common/ViewPicker";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { useLanguage } from "@/contexts/LanguageContext";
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
  view: "train" | "library";
  onViewChange: (view: "train" | "library") => void;
  /** Lựa chọn bộ công thức của lane đang mở (điện thoại). */
  setGroup?: ViewGroup | null;
  /** Mục thêm trong bảng tùy chọn (nhập, xuất tiến độ). */
  children?: (close: () => void) => ReactNode;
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
  view,
  onViewChange,
  setGroup,
  children,
}: StudyToolbarProps) {
  const { t } = useLanguage();
  const activeGroup = groupOfLane(lane);
  const live =
    catalogCount > 0
      ? { lane, progress: { mastered: masteredCount, total: catalogCount } }
      : undefined;

  const goalLine = (
    <div className="mt-3 flex items-center gap-x-4 sm:mt-4 sm:flex-wrap sm:gap-y-2">
      <p className="mb-0 whitespace-nowrap text-sm tabular-nums text-muted">
        <strong className="font-semibold text-ink">
          {reviewedToday}/{dailyGoal}
        </strong>{" "}
        {t("study.inlineToday")} <span aria-hidden="true">·</span>{" "}
        <strong className="font-semibold text-ink">{queueCount}</strong>{" "}
        {t("study.inlineQueue")}
      </p>
      <ProgressBar value={goalPercent} label={t("study.goalProgress")} size="xs" className="min-w-12 flex-1" />
    </div>
  );

  const groups = [
    viewGroup(
      t("study.tabLabel"),
      view,
      [
        { value: "train", label: t("study.tab.train") },
        { value: "library", label: t("study.tab.library") },
      ],
      onViewChange
    ),
  ];
  if (view === "library") {
    groups.push(
      viewGroup(
        t("study.groupLabel"),
        activeGroup.id,
        STUDY_LANE_GROUPS.map(group => {
          const known = groupProgress(group, progress, live);
          return {
            value: group.id,
            label: known ? `${t(group.labelKey)} · ${known.mastered}/${known.total}` : t(group.labelKey),
            heading: t(group.labelKey),
          };
        }),
        id => onLaneChange(STUDY_LANE_GROUPS.find(group => group.id === id)!.lanes[0]!)
      )
    );
    if (activeGroup.lanes.length > 1) {
      groups.push(viewGroup(t("study.laneLabel"), lane, activeGroup.lanes.map(id => ({ value: id, label: t(STUDY_LANE_LABEL_KEYS[id]) })), onLaneChange));
    }
  }

  if (view === "library" && setGroup) groups.push(setGroup);

  return (
    <div>
      <ViewPicker groups={groups}>{children}</ViewPicker>
      {view === "library" ? goalLine : null}
    </div>
  );
}
