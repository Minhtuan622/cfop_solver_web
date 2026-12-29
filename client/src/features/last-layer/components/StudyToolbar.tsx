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
  /** Thay cho con số khi chưa tính được hàng ôn (danh mục đang tải hoặc tải lỗi). */
  queuePending?: string;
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
  queuePending,
  masteredCount,
  catalogCount,
  progress = {},
  view,
  onViewChange,
  setGroup,
  children,
}: StudyToolbarProps) {
  const { t } = useLanguage();
  const live =
    catalogCount > 0
      ? { lane, progress: { mastered: masteredCount, total: catalogCount } }
      : undefined;

  const goalLine = (
    <div className="mt-3 flex items-center gap-x-4 sm:mt-4 sm:flex-wrap sm:gap-y-2">
      <p className="mb-0 text-sm tabular-nums text-muted sm:whitespace-nowrap">
        <strong className="font-semibold text-ink">
          {reviewedToday}/{dailyGoal}
        </strong>{" "}
        {t("study.inlineToday")} <span aria-hidden="true">·</span>{" "}
        {queuePending ?? <><strong className="font-semibold text-ink">{queueCount}</strong>{" "}
        {t("study.inlineQueue")}</>}
        {catalogCount > 0 ? (
          <>
            {" "}<span aria-hidden="true">·</span> {t("study.statMastered")}{" "}
            <strong className="font-semibold text-ink">{masteredCount}/{catalogCount}</strong>
          </>
        ) : null}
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
        { value: "library", label: t("study.tab.sets") },
      ],
      onViewChange
    ),
  ];
  // Một danh sách phẳng, hiện ở cả hai chế độ: chọn bộ nào là vào thẳng bộ đó, không phải qua khối rồi mới tới bộ.
  groups.push(
    viewGroup(
      t("study.groupLabel"),
      view === "library" ? lane : "",
      STUDY_LANE_GROUPS.flatMap(group => {
        const known = groupProgress(group, progress, live);
        return group.lanes.map(id => {
          const name =
            group.lanes.length > 1 ? `${t(group.labelKey)} · ${t(STUDY_LANE_LABEL_KEYS[id])}` : t(group.labelKey);
          return {
            value: id as string,
            label: known && group.lanes.length === 1 ? `${name} · ${known.mastered}/${known.total}` : name,
            heading: name,
          };
        });
      }),
      id => {
        onViewChange("library");
        onLaneChange(id as StudyLane);
      }
    )
  );
  if (view === "library" && setGroup) groups.push(setGroup);

  return (
    <div>
      <ViewPicker groups={groups}>{children}</ViewPicker>
      {view === "library" ? goalLine : null}
    </div>
  );
}
