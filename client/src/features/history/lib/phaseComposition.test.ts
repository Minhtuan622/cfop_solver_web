import { describe, expect, it } from "vitest";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import { COMPOSITION_PHASES, phaseComposition } from "./phaseComposition";

function complete(id: string, durations = [1000, 6000, 2000, 1000], patch: Partial<SolveHistoryEntry> = {}): SolveHistoryEntry {
  let markedAtMs = 0;
  return {
    id, createdAt: 1000, elapsedMs: durations.reduce((sum, value) => sum + value, 0),
    inspectionMs: 0, input: "R U", inputKind: "scramble", moves: 0,
    penalty: "none", solution: "", source: "manual", eventId: "333",
    tags: [], note: "",
    phaseSplits: COMPOSITION_PHASES.map((phase, index) => {
      const elapsedMs = durations[index];
      markedAtMs += elapsedMs;
      return { phase, elapsedMs, markedAtMs };
    }),
    ...patch,
  };
}

describe("History phase composition denominator", () => {
  it("does not combine averages from different partial measurement populations", () => {
    const full = complete("valid");
    const partial = complete("partial", [1000, 1000, 1000, 1000], {
      phaseSplits: [{ phase: "F2L", elapsedMs: 1000, markedAtMs: 1000 }],
    });
    const rows = phaseComposition([full, partial]);
    expect(rows?.map(row => row.value)).toEqual([1000, 6000, 2000, 1000]);
    expect(rows?.reduce((sum, row) => sum + (row.value ?? 0), 0)).toBe(10000);
  });

  it("keeps complete manual and coherent compressed Smart Cube measurements with the same denominator", () => {
    const manual = complete("manual");
    const legacy = complete("legacy", [2000, 5000, 2000, 1000], {
      source: "smartcube", moveTimes: undefined, sessionId: "regular",
    });
    const sessions = [{ id: "regular", name: "Regular", eventId: "333" as const, kind: "normal" as const, createdAt: 1 }];
    const rows = phaseComposition([manual, legacy], sessions);
    expect(rows?.map(row => row.value)).toEqual([1500, 5500, 2000, 1000]);
    expect(rows?.reduce((sum, row) => sum + row.value, 0)).toBe(10000);
  });

  it("rejects incomplete/contradictory, penalized, wrong event and practice evidence", () => {
    const sessions = [{ id: "old-practice", name: "Practice", eventId: "333" as const, kind: "practice" as const, createdAt: 1, deletedAt: 2 }];
    const removed = complete("removed");
    const invalid = [
      complete("mismatch", [1000, 2000, 3000, 4000], { elapsedMs: 5000 }),
      complete("partial", [1000, 6000, 2000, 1000], { phaseSplits: [] }),
      complete("zero", [1000, 6000, 0, 1000]),
      complete("dnf", [1000, 6000, 2000, 1000], { penalty: "DNF" }),
      complete("plus2", [1000, 6000, 2000, 1000], { penalty: "+2" }),
      complete("other-event", [1000, 6000, 2000, 1000], { eventId: "222" }),
      complete("video", [1000, 6000, 2000, 1000], { source: "video" }),
      complete("practice", [1000, 6000, 2000, 1000], { sessionId: "practice:oll" }),
      complete("old-practice", [1000, 6000, 2000, 1000], { sessionId: "old-practice" }),
      complete("legacy-tag", [1000, 6000, 2000, 1000], { tags: ["OLL-01"] }),
      complete("trace-conflict", [1000, 6000, 2000, 1000], { source: "smartcube", solution: "R U", moveTimes: [0, 1000] }),
      removed, { ...removed, deletedAt: 0 },
    ];
    expect(phaseComposition(invalid, sessions)).toBeNull();
    const genuine = complete("good");
    expect(phaseComposition([...invalid, genuine, { ...genuine }], sessions)?.map(row => row.value)).toEqual([1000, 6000, 2000, 1000]);
  });
});
