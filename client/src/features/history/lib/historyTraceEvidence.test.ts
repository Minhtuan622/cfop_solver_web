import { describe, expect, it } from "vitest";
import { importSolveHistory, readSolveHistory, type SolveHistoryEntry } from "@/lib/solveHistory";
import { applyFastMoves, isSolvedAnyOrientation, stateFromScramble } from "@/lib/fastCube";
import { analyzeSolve } from "@/features/timer/lib/solveAnalysis";
import { deriveMarks } from "@/features/timer/lib/solveMarks";
import { phaseTrend } from "./phaseTrend";
import { recognitionOf, recognitionPeers } from "./recognitionSummary";

function trace(patch: Partial<SolveHistoryEntry> = {}): SolveHistoryEntry {
  return {
    id: "complete", createdAt: 1, elapsedMs: 1000, inspectionMs: 0,
    input: "R U F", inputKind: "scramble", moves: 3,
    penalty: "none", solution: "F' U' R'", moveTimes: [0, 500, 1000],
    note: "", tags: [], phaseSplits: [], eventId: "333", source: "smartcube",
    ...patch,
  };
}

describe("History phase trace evidence", () => {
  it("does not label an unresolved replay as PLL even with plausible stored splits", () => {
    const incomplete = trace({ id: "partial", solution: "R U", moves: 2, moveTimes: [0, 1000] });
    expect(deriveMarks(incomplete.input, incomplete.solution.split(" "))).toBeNull();
    const splits: SolveHistoryEntry["phaseSplits"] = [
      { phase: "Cross", markedAtMs: 0, elapsedMs: 0 },
      { phase: "F2L", markedAtMs: 0, elapsedMs: 0 },
      { phase: "OLL", markedAtMs: 0, elapsedMs: 0 },
      { phase: "PLL", markedAtMs: 1000, elapsedMs: 1000 },
    ];
    for (const entry of [incomplete, { ...incomplete, phaseSplits: splits }]) {
      expect(phaseTrend([entry])).toEqual([]);
      expect(recognitionOf(entry)).toBeNull();
    }
    // Timer's explicit manual split analysis remains supported independently.
    expect(analyzeSolve({ moves: ["R", "U"], moveTimes: [0, 1000], phaseSplits: splits })).not.toBeNull();
  });

  it("requires a solved end, not only a completed OLL, in restored phase traces", () => {
    localStorage.clear();
    try {
      const unresolved = trace({ id: "unfinished-auf", input: "U R F", solution: "F' R' U" });
      const solved = trace({ id: "finished-auf", input: "U R F", solution: "F' R' U'" });
      const extra = trace({ id: "extra-turn", input: "U R F", solution: "F' R' U' R", moves: 4, moveTimes: [0, 300, 600, 1000] });
      const rotated = trace({ id: "rotated-finish", input: "U R F", solution: "F' R' U' x", moves: 4, moveTimes: [0, 300, 600, 1000] });
      expect(isSolvedAnyOrientation(applyFastMoves(stateFromScramble(unresolved.input), unresolved.solution))).toBe(false);
      expect(isSolvedAnyOrientation(applyFastMoves(stateFromScramble(extra.input), extra.solution))).toBe(false);
      expect(isSolvedAnyOrientation(applyFastMoves(stateFromScramble(rotated.input), rotated.solution))).toBe(true);
      importSolveHistory({ entries: [unresolved, solved, extra, rotated] });
      const restored = readSolveHistory();
      expect(restored).toHaveLength(4);
      const before = localStorage.getItem("cfop-solve-history-v1");
      expect.soft(phaseTrend(restored)).toHaveLength(2);
      for (const id of [unresolved.id, extra.id]) {
        const entry = restored.find(row => row.id === id)!;
        expect.soft(deriveMarks(entry.input, entry.solution.split(" "))).toBeNull();
        expect.soft(recognitionOf(entry)).toBeNull();
      }
      expect(deriveMarks(rotated.input, rotated.solution.split(" "))).not.toBeNull();
      expect(localStorage.getItem("cfop-solve-history-v1")).toBe(before);
    } finally {
      localStorage.clear();
    }
  });

  it("keeps the positive completed replay in both trend and recognition peers", () => {
    const complete = trace();
    expect(deriveMarks(complete.input, complete.solution.split(" "))).not.toBeNull();
    expect(phaseTrend([complete])).toHaveLength(1);
    expect(recognitionOf(complete)?.PLL).toBe(500);
    expect(recognitionPeers([trace({ id: "bad", solution: "R U", moveTimes: [0, 1000] }), complete], trace({ id: "current" }))).toEqual([{ PLL: 500 }]);
    expect(phaseTrend([trace({ moveTimes: [0, 1000, 1000] })])).toHaveLength(1);
  });

  it("fails closed for malformed or missing trace, legacy compressed records and unverifiable state input", () => {
    const base = trace();
    const compressed = trace({
      moveTimes: undefined,
      phaseSplits: [{ phase: "PLL", markedAtMs: 1000, elapsedMs: 1000 }],
    });
    for (const entry of [
      trace({ moveTimes: [0, NaN, 1000] }),
      trace({ moveTimes: [-1, 500, 1000] }),
      trace({ moveTimes: [0, 1000, 500] }),
      trace({ moveTimes: [0, 1000] }),
      trace({ inputKind: "state" }),
      trace({ eventId: "222" }),
      compressed,
      { ...compressed, source: "manual" as const },
    ]) {
      expect(phaseTrend([entry])).toEqual([]);
      expect(recognitionOf(entry)).toBeNull();
    }
    expect(base.elapsedMs).toBe(1000);
    expect(compressed.phaseSplits).toHaveLength(1);
  });
});
