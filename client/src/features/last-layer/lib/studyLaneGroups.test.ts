import { describe, expect, it } from "vitest";
import {
  STUDY_LANE_GROUPS,
  STUDY_LANE_LABEL_KEYS,
  groupOfLane,
  groupProgress,
  type StudyLane,
} from "./studyLaneGroups";

const ALL_LANES = Object.keys(STUDY_LANE_LABEL_KEYS) as StudyLane[];

describe("Nhóm loại luyện tập", () => {
  it("mỗi loại thuộc đúng một nhóm và nhóm nào cũng có loại", () => {
    const seen = STUDY_LANE_GROUPS.flatMap(group => group.lanes);
    expect([...seen].sort()).toEqual([...ALL_LANES].sort());
    expect(new Set(seen).size).toBe(seen.length);
    for (const group of STUDY_LANE_GROUPS) expect(group.lanes.length).toBeGreaterThan(0);
  });

  it("gom Last Layer, 3-Style BLD, CFOP và Roux vào 3×3×3, FTO gồm hai loại", () => {
    const g333 = STUDY_LANE_GROUPS.find(group => group.id === "333")!;
    expect(g333.lanes).toEqual(["lastLayer", "bld", "cfop", "roux"]);
    expect(groupOfLane("cfop").id).toBe("333");
    expect(groupOfLane("l3t2").id).toBe("fto");
    expect(groupOfLane("twoByTwo").id).toBe("twoByTwo");
  });

  it("nhãn nhóm luôn là tên event, không kèm phương pháp", () => {
    expect(STUDY_LANE_GROUPS.map(group => group.labelKey)).toEqual([
      "study.group333",
      "study.group222",
      "study.groupPyraminx",
      "study.groupSkewb",
      "study.groupSq1",
      "study.group444",
      "study.group555",
      "study.groupFto",
    ]);
  });

  it("tiến độ nhóm cộng các loại đã biết và ưu tiên số của loại đang mở", () => {
    const group = STUDY_LANE_GROUPS.find(g => g.id === "333")!;
    const stored = {
      lastLayer: { mastered: 2, total: 10 },
      cfop: { mastered: 5, total: 20 },
    };
    expect(groupProgress(group, stored)).toEqual({ mastered: 7, total: 30 });
    expect(
      groupProgress(group, stored, { lane: "cfop", progress: { mastered: 8, total: 20 } })
    ).toEqual({ mastered: 10, total: 30 });
    expect(groupProgress(group, {})).toBeUndefined();
  });
});
