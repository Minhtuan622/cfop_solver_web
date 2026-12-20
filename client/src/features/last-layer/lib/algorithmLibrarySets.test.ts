import { describe, expect, it } from "vitest";
import { studyLaneForQuery } from "../components/LastLayerStudyLab";
import {
  ALGORITHM_LIBRARY_SETS,
  LIBRARY_GROUPS,
  librarySetById,
  reviewHrefForCase,
} from "./algorithmLibrarySets";
import { STUDY_LANE_GROUPS } from "./studyLaneGroups";

describe("algorithm library sets", () => {
  it("covers every practice lane of the review page, not only ZBLL/1LLL", () => {
    const lanes = new Set(ALGORITHM_LIBRARY_SETS.map(set => set.lane));
    for (const group of STUDY_LANE_GROUPS) {
      for (const lane of group.lanes) expect(lanes.has(lane)).toBe(true);
    }
    expect(LIBRARY_GROUPS.map(group => group.id)).toEqual(STUDY_LANE_GROUPS.map(group => group.id));
  });

  it("has unique ids and falls back to ZBLL/1LLL for an unknown id", () => {
    const ids = ALGORITHM_LIBRARY_SETS.map(set => set.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(librarySetById("nope").lane).toBe("lastLayer");
    expect(librarySetById("222-eg1").family).toBe("eg1");
  });

  it("links each case to the matching lane of the review page", () => {
    for (const set of ALGORITHM_LIBRARY_SETS) {
      const href = reviewHrefForCase(set, { id: "X-1", family: set.family ?? "f" });
      const params = new URLSearchParams(href.split("?")[1]);
      expect(params.get("case")).toBe("X-1");
      expect(studyLaneForQuery(params.get("lane"))).toBe(set.lane);
    }
  });
});
