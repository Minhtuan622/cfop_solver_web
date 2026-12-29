import { describe, expect, it } from "vitest";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import { videoEndpointEvidence } from "./videoEndpointEvidence";

const entry: SolveHistoryEntry = {
  id: "v", createdAt: 1, elapsedMs: 1000, inspectionMs: 0,
  input: "R U", inputKind: "scramble", solution: "U' R'", moves: 2,
  penalty: "none", moveTimes: [100, 900], tags: [], phaseSplits: [], note: "",
  eventId: "333", source: "video",
};

describe("saved video phase endpoint evidence", () => {
  it("keeps last endpoint distinct from marked duration, with no invented tail or stored split dependency", () => {
    const evidence = videoEndpointEvidence(entry)!;
    expect(evidence.splits.map(split => split.phase)).toEqual(["Cross", "F2L", "OLL", "PLL"]);
    expect(evidence.splits[3].markedAtMs).toBe(900);
    expect(evidence.splits.reduce((sum, split) => sum + split.elapsedMs, 0)).toBe(900);
    expect(videoEndpointEvidence({ ...entry, moveTimes: [900, 900] })?.splits[3].markedAtMs).toBe(900);
    expect(entry.elapsedMs).toBe(1000);
    expect(entry.phaseSplits).toEqual([]);
    expect(entry.moveTimes).toEqual([100, 900]);
  });

  it("rejects unverified, missing, out-of-bounds or unsolved timing without changing it", () => {
    for (const patch of [
      { source: undefined }, { source: "smartcube" as const }, { moveTimes: undefined },
      { moveTimes: [100] }, { moveTimes: [-1, 900] }, { moveTimes: [100, 1001] },
      { moveTimes: [900, 100] }, { moveTimes: [100, NaN] }, { elapsedMs: 0 },
      { solution: "U R" }, { eventId: "222" as const }, { inputKind: "state" as const },
    ]) expect(videoEndpointEvidence({ ...entry, ...patch })).toBeNull();
  });
});
