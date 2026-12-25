import type { LaneProgress, LaneProgressMap } from "./studyLaneProgress";

export type StudyLane =
  | "lastLayer"
  | "bld"
  | "cfop"
  | "twoByTwo"
  | "pyraminx"
  | "skewb"
  | "roux"
  | "sq1"
  | "parity"
  | "l2e"
  | "l3t"
  | "l3t2";

export type StudyLaneGroupId =
  | "333"
  | "twoByTwo"
  | "pyraminx"
  | "skewb"
  | "sq1"
  | "parity"
  | "l2e"
  | "fto";

export type StudyLaneGroup = {
  id: StudyLaneGroupId;
  /** Khóa i18n của nhãn nhóm: luôn là tên event (3×3×3, 5×5...), phương pháp nằm ở loại bên trong. */
  labelKey: string;
  /** Các loại luyện tập trong nhóm; phần tử đầu là loại mở khi bấm nhóm. */
  lanes: readonly StudyLane[];
};

export const STUDY_LANE_LABEL_KEYS: Readonly<Record<StudyLane, string>> = {
  lastLayer: "study.laneLastLayer",
  bld: "study.laneBld",
  cfop: "study.laneCfop",
  roux: "study.laneRoux",
  twoByTwo: "study.laneTwoByTwo",
  pyraminx: "study.lanePyraminx",
  skewb: "study.laneSkewb",
  sq1: "study.laneSq1",
  parity: "study.laneParity",
  l2e: "study.laneL2E",
  l3t: "study.laneL3T",
  l3t2: "study.laneL3T2",
};

export const STUDY_LANE_GROUPS: readonly StudyLaneGroup[] = [
  { id: "333", labelKey: "study.group333", lanes: ["lastLayer", "bld", "cfop", "roux"] },
  { id: "twoByTwo", labelKey: "study.group222", lanes: ["twoByTwo"] },
  { id: "pyraminx", labelKey: "study.groupPyraminx", lanes: ["pyraminx"] },
  { id: "skewb", labelKey: "study.groupSkewb", lanes: ["skewb"] },
  { id: "sq1", labelKey: "study.groupSq1", lanes: ["sq1"] },
  { id: "parity", labelKey: "study.group444", lanes: ["parity"] },
  { id: "l2e", labelKey: "study.group555", lanes: ["l2e"] },
  { id: "fto", labelKey: "study.groupFto", lanes: ["l3t", "l3t2"] },
];

/** Tên hiện cho người dùng của một bộ: nhóm có nhiều bộ thì kèm tên bộ. */
export function laneName(group: StudyLaneGroup, lane: StudyLane, t: (key: string) => string) {
  return group.lanes.length > 1 ? `${t(group.labelKey)} · ${t(STUDY_LANE_LABEL_KEYS[lane])}` : t(group.labelKey);
}

export function groupOfLane(lane: StudyLane): StudyLaneGroup {
  return STUDY_LANE_GROUPS.find(group => group.lanes.includes(lane))!;
}

/**
 * Tiến độ gộp của một nhóm: tổng case đã thuộc / tổng case của những loại đã biết.
 * `live` ghi đè số của loại đang mở (số đang hiển thị mới nhất).
 */
export function groupProgress(
  group: StudyLaneGroup,
  progress: LaneProgressMap,
  live?: { lane: StudyLane; progress: LaneProgress }
): LaneProgress | undefined {
  let mastered = 0;
  let total = 0;
  for (const lane of group.lanes) {
    const known =
      live && live.lane === lane && live.progress.total > 0
        ? live.progress
        : progress[lane];
    if (!known) continue;
    mastered += known.mastered;
    total += known.total;
  }
  return total > 0 ? { mastered, total } : undefined;
}
