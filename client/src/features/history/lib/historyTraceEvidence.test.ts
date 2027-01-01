import { describe, expect, it } from "vitest";
import { importSolveHistory, readSolveHistory, type SolveHistoryEntry } from "@/lib/solveHistory";
import { applyFastMoves, isSolvedAnyOrientation, stateFromScramble } from "@/lib/fastCube";
import { analyzeSolve } from "@/features/timer/lib/solveAnalysis";
import { deriveMarks } from "@/features/timer/lib/solveMarks";
import { PLL_CASES } from "@/features/cfop/lib/cfopCatalogData";
import { drawPractice } from "@/features/timer/lib/practiceScrambles";
import { invertAlgorithm } from "@/lib/fastCube";
import type { SolveSession } from "@/lib/solveSessions";
import { phaseTrend } from "./phaseTrend";
import { recognitionOf, recognitionPeers, summarizeRecognition } from "./recognitionSummary";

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

  it("does not compare an ordinary transition pause against isolated practice, including a merged or deleted practice session", () => {
    const own = trace({ id: "own" });
    const draw = drawPractice("pll", PLL_CASES, { exactId: "PLL-T", random: () => 0 });
    const solution = invertAlgorithm(draw.scramble);
    const turns = solution.split(/\s+/);
    const drill = (id: string, sessionId?: string) => trace({
      id, sessionId, input: draw.scramble, solution, moves: turns.length,
      moveTimes: turns.map((_, i) => i * 100), elapsedMs: (turns.length - 1) * 100, tags: [draw.caseId],
    });
    const sessions: SolveSession[] = [
      { id: "normal", name: "Normal", kind: "normal", eventId: "333", createdAt: 1 },
      { id: "old-practice", name: "Old practice", kind: "practice", eventId: "333", createdAt: 1, deletedAt: 2 },
    ];
    const isolated = [drill("prefix", "practice:pll"), drill("deleted-metadata", "old-practice"), drill("merged", "normal"), drill("unknown-legacy", "missing-metadata"), drill("no-metadata")];
    expect(isolated.map(recognitionOf)).toEqual(Array(5).fill({ PLL: 0 }));
    expect(recognitionOf(own)).toEqual({ PLL: 500 });
    expect(summarizeRecognition(recognitionOf(own)!, recognitionPeers(isolated, own, sessions))).toEqual([
      { phase: "PLL", ms: 500, averageMs: null, slow: false },
    ]);
    const ordinary = [
      trace({ id: "normal-annotated", sessionId: "normal", tags: [draw.caseId] }),
      trace({ id: "legacy-normal", sessionId: "unknown-normal" }),
      trace({ id: "default" }),
    ];
    expect(recognitionPeers([...isolated, ...ordinary], own, sessions)).toEqual(Array(3).fill({ PLL: 500 }));
    expect(summarizeRecognition(recognitionOf(own)!, recognitionPeers([...isolated, ...ordinary], own, sessions))).toEqual([
      { phase: "PLL", ms: 500, averageMs: 500, slow: false },
    ]);
    for (const entry of isolated) {
      expect(recognitionPeers(ordinary, entry, sessions)).toEqual([]);
      expect(recognitionOf(entry)).toEqual({ PLL: 0 });
    }
  });

  it("withholds comparison for unresolved direct-family annotations without changing replay or legacy unknown-source peers", () => {
    const current = trace({ id: "own" });
    const sessions: SolveSession[] = [{ id: "normal", name: "Normal", kind: "normal", eventId: "333", createdAt: 1 }];
    const unresolved = [trace({ id: "zbll", tags: ["ZBLLU-1"], sessionId: "normal" }), trace({ id: "1lll", tags: ["1LLL-01-1"], sessionId: "normal" })];
    const video = trace({ id: "legacy", source: undefined });
    expect(unresolved.map(recognitionOf)).toEqual([{ PLL: 500 }, { PLL: 500 }]);
    expect(recognitionPeers([...unresolved, video], current, sessions)).toEqual([{ PLL: 500 }]);
    expect(recognitionPeers([video], unresolved[0], sessions)).toEqual([]);
    expect(phaseTrend([...unresolved, video])).toHaveLength(3);
  });

  it("excludes saved video endpoints from pause comparisons and the trend before the cap, retaining ordinary and unknown traces", () => {
    const ordinary = trace({ id: "ordinary", input: "R U", solution: "U' R'", moves: 2, moveTimes: [100, 900] });
    const video = trace({ ...ordinary, id: "video", source: "video" });
    const fullIntervalVideo = trace({ ...video, id: "full-video", moveTimes: [200, 900] });
    expect(recognitionOf(ordinary)).toEqual({ PLL: 800 });
    expect(recognitionOf({ ...ordinary, source: undefined })).toEqual({ PLL: 800 });
    expect(recognitionOf(video)).toBeNull();
    expect(recognitionOf(fullIntervalVideo)).toBeNull();
    expect(recognitionPeers([video, fullIntervalVideo], ordinary)).toEqual([]);
    expect(recognitionPeers([ordinary], video)).toEqual([]);
    expect(phaseTrend([...Array.from({ length: 30 }, (_, i) => ({ ...video, id: "v" + i })), ordinary])).toHaveLength(1);
    expect(phaseTrend([video, fullIntervalVideo])).toEqual([]);
    expect(video.moveTimes).toEqual([100, 900]);
    expect(video.elapsedMs).toBe(1000);
  });

  it("preserves imported traces but refuses timing attribution when a token contains zero or multiple turns", () => {
    localStorage.clear();
    try {
      const entries = [
        trace({ id: "grouped", solution: "F',U' R'", moves: 3, moveTimes: [0, 1000] }),
        trace({ id: "punctuation", solution: "F' , U' R'", moves: 3, moveTimes: [0, 250, 500, 1000] }),
        trace({ id: "canonical" }),
        trace({ id: "formatted", solution: "(F’),\tU’,\nR’" }),
        trace({ id: "rotated", solution: "F' U' R' x", moves: 4, moveTimes: [0, 500, 1000, 1000] }),
      ];
      importSolveHistory({ entries });
      const restored = readSolveHistory();
      expect(restored).toHaveLength(5);
      expect(restored.find(row => row.id === "grouped")?.moveTimes).toEqual([0, 1000]);
      expect(restored.find(row => row.id === "punctuation")?.moveTimes).toEqual([0, 250, 500, 1000]);
      const before = localStorage.getItem("cfop-solve-history-v1");
      for (const id of ["grouped", "punctuation"]) {
        const entry = restored.find(row => row.id === id)!;
        expect(isSolvedAnyOrientation(applyFastMoves(stateFromScramble(entry.input), entry.solution))).toBe(true);
        expect.soft(phaseTrend([entry])).toEqual([]);
        expect.soft(recognitionOf(entry)).toBeNull();
      }
      expect.soft(phaseTrend(restored)).toHaveLength(3);
      const canonical = restored.find(row => row.id === "canonical")!;
      const formatted = restored.find(row => row.id === "formatted")!;
      expect(phaseTrend([formatted])).toEqual(phaseTrend([canonical]));
      expect(recognitionOf(formatted)).toEqual(recognitionOf(canonical));
      expect(recognitionOf(restored.find(row => row.id === "rotated")!)).not.toBeNull();
      expect(localStorage.getItem("cfop-solve-history-v1")).toBe(before);
    } finally {
      localStorage.clear();
    }
  });

  it("retains one-to-one timings for supported wide, slice and numbered aliases", () => {
    const canonical = trace({ input: "Rw M E' U", solution: "U' E M' r'", moves: 4, moveTimes: [0, 500, 500, 1000] });
    const aliases = { ...canonical, id: "aliases", solution: "U3 E1 M3 Rw3" };
    expect(isSolvedAnyOrientation(applyFastMoves(stateFromScramble(canonical.input), aliases.solution))).toBe(true);
    expect(phaseTrend([canonical])).toHaveLength(1);
    expect(phaseTrend([aliases])).toEqual(phaseTrend([canonical]));
    expect(recognitionOf(aliases)).toEqual(recognitionOf(canonical));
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
