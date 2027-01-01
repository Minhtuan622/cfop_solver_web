import { describe, expect, it } from "vitest";
import { SOLVED_FAST_STATE, applyFastMoves, invertAlgorithm, stateFromScramble } from "@/lib/fastCube";
import { importSolveHistory, readSolveHistory, type SolveHistoryEntry } from "@/lib/solveHistory";
import { phaseComposition } from "@/features/history/lib/phaseComposition";
import { buildCoachAnalysis } from "./coachAnalysis";
import { deriveMarks, isCrossSolved, isLastLayerOriented, marksToSplits, normalizeState, solvedPairCount } from "@/features/timer/lib/solveMarks";

const crossAndF2L = "F R D R U R' F U F' R' U' R L U L'";
const oll = "R U2 R' U' R U' R'";
const pll = "R U R' U' R' F R2 U' R' U' R U R' F'";
const lowerCornerCycle = "R' B R' F2 R B' R' F2 R2";
const scramble = invertAlgorithm([crossAndF2L, oll, pll].join(" "));
const initial = stateFromScramble(scramble);

describe("CFOP phase boundaries", () => {
  it("does not mark OLL complete while previously solved F2L slots are displaced", () => {
    // Same scramble and final solved state; insert a bottom-only corner cycle
    // before OLL, and undo it after orienting the top. All moves are face turns.
    const moves = [crossAndF2L, lowerCornerCycle, oll, invertAlgorithm(lowerCornerCycle), pll].join(" ").split(" ");
    const at = (index: number) => applyFastMoves(initial, moves.slice(0, index).join(" "));
    const premature = at(31);
    expect(isCrossSolved(premature)).toBe(true);
    expect(isLastLayerOriented(premature)).toBe(true);
    expect(solvedPairCount(premature)).toBe(1);
    expect(at(moves.length)).toBe(SOLVED_FAST_STATE);

    const marks = deriveMarks(scramble, moves)!;
    expect(marks.face).toBe("D");
    expect(marks.cross).toBe(3);
    expect(marks.pairs[3]).toBe(15);
    expect(marks.oll).toBeGreaterThan(31);
    const completed = normalizeState(at(marks.oll), marks.face);
    expect(isCrossSolved(completed)).toBe(true);
    expect(solvedPairCount(completed)).toBe(4);
    expect(isLastLayerOriented(completed)).toBe(true);
    const times = moves.map((_, index) => index * 100);
    expect(marksToSplits(marks, times)[2].markedAtMs).toBe(times[marks.oll - 1]);
  });

  it("excludes a retained contradictory OLL mark from broad Coach statistics, not total time", () => {
    const moves = [crossAndF2L, lowerCornerCycle, oll, invertAlgorithm(lowerCornerCycle), pll].join(" ").split(" ");
    const moveTimes = moves.map((_, index) => index * 100);
    const marks = deriveMarks(scramble, moves)!;
    const now = 1_800_000_000_000;
    const valid: SolveHistoryEntry = {
      id: "correct", createdAt: now - 100, elapsedMs: moveTimes.at(-1)!, inspectionMs: 0,
      eventId: "333", inputKind: "scramble", input: scramble, solution: moves.join(" "), source: "smartcube",
      moves: moves.length, penalty: "none", note: "", tags: [], moveTimes, phaseSplits: marksToSplits(marks, moveTimes),
    };
    // The old false OLL boundary yields positive coherent durations but the
    // matching actual state has only one solved slot.
    const bad = { ...valid, id: "bad", phaseSplits: marksToSplits({ ...marks, oll: 31 }, moveTimes) };
    expect(buildCoachAnalysis([bad], [], now)).toMatchObject({ validCount: 1, phaseSampleCount: 0 });
    expect(buildCoachAnalysis([valid], [], now)).toMatchObject({ validCount: 1, phaseSampleCount: 1 });
    // Historical storage compaction can drop the whole timestamp vector.
    const compacted = { ...valid, id: "legacy", moveTimes: undefined };
    expect(buildCoachAnalysis([compacted], [], now)).toMatchObject({ validCount: 1, phaseSampleCount: 1 });
    const malformed = { ...valid, id: "malformed", moveTimes: [0, 100] };
    expect(buildCoachAnalysis([malformed], [], now)).toMatchObject({ validCount: 1, phaseSampleCount: 0 });
  });

  it("does not treat a restored grouped-turn timestamp as a measured split in Coach or Analytics", () => {
    const moves = [crossAndF2L, oll, pll].join(" ").split(" ");
    const now = 1_800_000_000_000;
    const fullTimes = moves.map((_, index) => index * 100);
    const valid: SolveHistoryEntry = {
      id: "valid", createdAt: now - 100, elapsedMs: fullTimes.at(-1)!, inspectionMs: 0,
      eventId: "333", inputKind: "scramble", input: scramble, solution: moves.join(" "), source: "smartcube",
      moves: moves.length, penalty: "none", note: "", tags: [], moveTimes: fullTimes,
      phaseSplits: marksToSplits(deriveMarks(scramble, moves)!, fullTimes),
    };
    // One whitespace token contains two face turns. Its endpoint still solves,
    // but one timestamp cannot establish the individual turn cadence.
    const groupedMoves = [moves[0] + "," + moves[1], ...moves.slice(2)];
    const groupedTimes = fullTimes.slice(1).map(value => value - 100);
    const grouped: SolveHistoryEntry = {
      ...valid, id: "grouped", solution: groupedMoves.join(" "), moveTimes: groupedTimes,
      elapsedMs: groupedTimes.at(-1)!,
      phaseSplits: marksToSplits({ face: "D", cross: 2, pairs: [5, 8, 11, 14], oll: 21, total: 35 }, groupedTimes),
    };
    expect(applyFastMoves(initial, grouped.solution)).toBe(SOLVED_FAST_STATE);
    localStorage.clear();
    try {
      importSolveHistory({ entries: [valid, grouped] });
      const restored = readSolveHistory();
      expect(restored).toHaveLength(2);
      expect(restored.find(row => row.id === "grouped")?.moveTimes).toEqual(groupedTimes);
      const before = localStorage.getItem("cfop-solve-history-v1");
      expect.soft(buildCoachAnalysis(restored, [], now)).toMatchObject({
        validCount: 2, phaseSampleCount: 1, phaseSourceCounts: { manual: 0, smartcube: 1, other: 0 },
      });
      expect.soft(phaseComposition(restored, [], now)).toEqual(phaseComposition([valid], [], now));
      expect(localStorage.getItem("cfop-solve-history-v1")).toBe(before);
    } finally {
      localStorage.clear();
    }
  });

  it("keeps the genuine phase boundaries and measured timestamps on a normal solve", () => {
    const moves = [crossAndF2L, oll, pll].join(" ").split(" ");
    const marks = deriveMarks(scramble, moves)!;
    expect(marks).toEqual({ face: "D", cross: 3, pairs: [6, 9, 12, 15], oll: 22, total: 36 });
    expect(marksToSplits(marks, moves.map((_, index) => index * 100)).map(split => split.markedAtMs))
      .toEqual([200, 1400, 2100, 3500]);
  });
});
