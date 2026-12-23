import type { StudyLane, StudyLaneGroupId } from "./studyLaneGroups";
import { STUDY_LANE_GROUPS } from "./studyLaneGroups";

/**
 * Các bộ công thức trên trang Thư viện công thức, xếp theo event.
 * Mỗi bộ trỏ về một loại luyện tập (lane) của trang Ôn tập, và với lane nhiều bộ thì thêm `family`.
 */
export type AlgorithmLibrarySet = {
  id: string;
  group: StudyLaneGroupId;
  lane: StudyLane;
  /** Bộ con của lane có nhiều bộ (2×2 CLL, Square-1 CS...). */
  family?: string;
  /** Khoá i18n của nhãn; `count` được điền vào nếu nhãn có. */
  labelKey: string;
};

export const ALGORITHM_LIBRARY_SETS: readonly AlgorithmLibrarySet[] = [
  { id: "zbll-1lll", group: "333", lane: "lastLayer", labelKey: "library.setLastLayer" },
  { id: "cfop", group: "333", lane: "cfop", labelKey: "library.setCfop" },
  { id: "roux-cmll", group: "333", lane: "roux", family: "cmll", labelKey: "library.setRouxCmll" },
  { id: "roux-lse", group: "333", lane: "roux", family: "lse", labelKey: "library.setRouxLse" },
  { id: "bld", group: "333", lane: "bld", labelKey: "study.laneBld" },
  { id: "222-cll", group: "twoByTwo", lane: "twoByTwo", family: "cll", labelKey: "twoByTwo.setCll" },
  { id: "222-pbl", group: "twoByTwo", lane: "twoByTwo", family: "pbl", labelKey: "twoByTwo.setPbl" },
  { id: "222-eg1", group: "twoByTwo", lane: "twoByTwo", family: "eg1", labelKey: "twoByTwo.setEg1" },
  { id: "222-eg2", group: "twoByTwo", lane: "twoByTwo", family: "eg2", labelKey: "twoByTwo.setEg2" },
  { id: "pyra-l4e", group: "pyraminx", lane: "pyraminx", family: "l4e", labelKey: "pyraminx.setL4e" },
  { id: "pyra-ll", group: "pyraminx", lane: "pyraminx", family: "ll", labelKey: "pyraminx.setLl" },
  { id: "skewb-int", group: "skewb", lane: "skewb", family: "sarah-intermediate", labelKey: "skewb.setSarahIntermediate" },
  { id: "skewb-adv", group: "skewb", lane: "skewb", family: "sarah-advanced", labelKey: "skewb.setSarahAdvanced" },
  { id: "sq1-cs", group: "sq1", lane: "sq1", family: "cs", labelKey: "sq1.setCs" },
  { id: "sq1-cp", group: "sq1", lane: "sq1", family: "cp", labelKey: "sq1.setCp" },
  { id: "sq1-csp", group: "sq1", lane: "sq1", family: "csp", labelKey: "sq1.setCsp" },
  { id: "sq1-eo", group: "sq1", lane: "sq1", family: "eo", labelKey: "sq1.setEo" },
  { id: "sq1-ep", group: "sq1", lane: "sq1", family: "ep", labelKey: "sq1.setEp" },
  { id: "sq1-obl", group: "sq1", lane: "sq1", family: "obl", labelKey: "sq1.setObl" },
  { id: "444-parity", group: "parity", lane: "parity", labelKey: "study.laneParity" },
  { id: "555-l2e", group: "l2e", lane: "l2e", labelKey: "study.laneL2E" },
  { id: "fto-l3t", group: "fto", lane: "l3t", labelKey: "study.laneL3T" },
  { id: "fto-2look", group: "fto", lane: "l3t2", labelKey: "study.laneL3T2" },
];

/** Người mới mở Thư viện thấy bộ cơ bản nhất, không phải hơn nghìn case ZBLL/1LLL. */
export const DEFAULT_LIBRARY_SET = ALGORITHM_LIBRARY_SETS.find(set => set.id === "cfop")!;

export function librarySetById(id: string | null | undefined): AlgorithmLibrarySet {
  return ALGORITHM_LIBRARY_SETS.find(set => set.id === id) ?? DEFAULT_LIBRARY_SET;
}

export function librarySetsOfGroup(group: StudyLaneGroupId): AlgorithmLibrarySet[] {
  return ALGORITHM_LIBRARY_SETS.filter(set => set.group === group);
}

/** Nhóm event theo thứ tự của trang Ôn tập; nhóm nào cũng có ít nhất một bộ. */
export const LIBRARY_GROUPS = STUDY_LANE_GROUPS.filter(group =>
  ALGORITHM_LIBRARY_SETS.some(set => set.group === group.id)
);

/** Giá trị `?lane=` mà trang Ôn tập hiểu (xem `studyLaneForQuery`). */
const LANE_QUERY: Readonly<Record<StudyLane, string>> = {
  lastLayer: "",
  bld: "bld",
  cfop: "cfop",
  roux: "roux",
  twoByTwo: "2x2",
  pyraminx: "pyraminx",
  skewb: "skewb",
  sq1: "sq1",
  parity: "parity",
  l2e: "l2e",
  l3t: "l3t",
  l3t2: "l3t2",
};

/** Đường dẫn mở một case của bộ này trong trang Ôn tập. */
export function reviewHrefForCase(set: AlgorithmLibrarySet, item: { id: string; family: string }): string {
  const params = new URLSearchParams();
  if (set.lane !== "lastLayer") params.set("lane", LANE_QUERY[set.lane]);
  params.set("family", item.family);
  params.set("case", item.id);
  return `/learn/review?${params.toString()}`;
}
