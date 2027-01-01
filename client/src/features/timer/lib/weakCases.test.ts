import { describe, expect, it } from "vitest";
import { collectCaseSamples, detectWeakCases, samplesFromSolve, type CaseSample } from "./weakCases";
import { CFOP_CATALOG } from "@/features/cfop/lib/cfopCatalog";
import { importSolveHistory, readSolveHistory, type SolveHistoryEntry } from "@/lib/solveHistory";
import { deriveMarks, marksToSplits } from "./solveMarks";
import { applyFastMoves, invertAlgorithm, isSolvedAnyOrientation, parseFastMoves, stateFromScramble } from "@/lib/fastCube";
import type { SolveAnalysis } from "./solveAnalysis";

const sample = (family: "oll" | "pll", id: string, ms: number): CaseSample => ({ family, id, name: id, ms });

describe("phát hiện case yếu", () => {
  it("chỉ chọn case chậm hơn nền cả tỉ lệ lẫn mili giây, từ đủ số mẫu", () => {
    const samples = [
      ...[1000, 1100, 900, 1000].map(ms => sample("oll", "OLL-27", ms)),
      ...[1000, 1050].map(ms => sample("oll", "OLL-26", ms)),
      ...[2200, 2600, 2400].map(ms => sample("oll", "OLL-21", ms)),
      sample("oll", "OLL-1", 9000), // chỉ một mẫu: không kết luận
      ...[600, 700].map(ms => sample("pll", "PLL-Ua", ms)),
      ...[650, 640].map(ms => sample("pll", "PLL-H", ms)),
    ];
    const weak = detectWeakCases(samples);
    expect(weak.map(item => item.id)).toEqual(["OLL-21"]);
    expect(weak[0]).toMatchObject({ family: "oll", samples: 3, medianMs: 2400 });
    expect(weak[0].ratio).toBeGreaterThan(1.3);
  });

  it("không báo case chỉ chậm hơn nền vài chục mili giây", () => {
    const samples = [...Array(4)].map(() => sample("pll", "PLL-A", 300)).concat([sample("pll", "PLL-B", 430), sample("pll", "PLL-B", 440)]);
    expect(detectWeakCases(samples)).toEqual([]);
  });

  it("xếp case hay gặp và chậm lên đầu", () => {
    const base = [...Array(6)].map(() => sample("oll", "OLL-27", 1000));
    const rare = [2000, 2000].map(ms => sample("oll", "OLL-A", ms));
    const frequent = [2000, 2000, 2000, 2000].map(ms => sample("oll", "OLL-B", ms));
    expect(detectWeakCases([...base, ...rare, ...frequent]).map(item => item.id)).toEqual(["OLL-B", "OLL-A"]);
  });

  it("lấy mẫu từ pha OLL/PLL và bỏ qua skip", () => {
    const analysis = {
      phases: [
        { phase: "OLL", turns: 9, start: 0, end: 9, recognitionMs: 500, executionMs: 1500, tps: 5 },
        { phase: "PLL", turns: 12, start: 9, end: 21, recognitionMs: 800, executionMs: 1700, tps: 6 },
      ],
    } as unknown as SolveAnalysis;
    expect(samplesFromSolve({ oll: { id: "OLL-21", name: "OLL 21", auf: 0 }, pll: { id: "PLL-Ua", name: "Ua", auf: 1 } }, analysis).map(item => item.ms)).toEqual([2000, 2500]);
    expect(samplesFromSolve({ oll: "skip", pll: null }, analysis)).toEqual([]);
  });
});

describe("case sample replay evidence", () => {
  it("rejects false case timing from grouped or punctuation-only tokens while preserving individual timed aliases", () => {
    const catalog = {
      oll: CFOP_CATALOG.filter(item => item.family === "oll"),
      pll: CFOP_CATALOG.filter(item => item.family === "pll"),
    };
    const oll = catalog.oll.find(item => item.id === "OLL-26")!;
    const pll = catalog.pll.find(item => item.id === "PLL-T")!;
    const moves = parseFastMoves(["F R D", "R U R'", oll.algorithm, pll.algorithm].join(" "));
    const input = invertAlgorithm(moves.join(" "));
    const moveTimes = moves.map((_, index) => index * 100);
    const marks = deriveMarks(input, moves)!;
    const full: SolveHistoryEntry = {
      id: "complete", createdAt: 1000, elapsedMs: moveTimes.at(-1)!, inspectionMs: 0,
      input, inputKind: "scramble", moves: moves.length, solution: moves.join(" "), penalty: "none", moveTimes,
      note: "", tags: [], phaseSplits: marksToSplits(marks, moveTimes), eventId: "333", source: "smartcube",
    };
    expect(moves).toHaveLength(27);
    expect(collectCaseSamples([full], catalog)).toMatchObject([
      { family: "oll", id: "OLL-26", ms: 700 }, { family: "pll", id: "PLL-T", ms: 1400 },
    ]);

    // Compress two adjacent moves in each of OLL and PLL into one token.
    // The replay still solves, but the token count no longer proves the timing.
    const pairStarts = [marks.pairs[3], marks.oll];
    const groupedMoves = moves.flatMap((move, index) => pairStarts.includes(index)
      ? [move + "," + moves[index + 1]] : pairStarts.includes(index - 1) ? [] : [move]);
    const punctuationMoves = [...moves.slice(0, marks.pairs[3] + 1), ",", ...moves.slice(marks.pairs[3] + 1)];
    const malformed = (id: string, tokens: string[]): SolveHistoryEntry => ({
      ...full, id, solution: tokens.join(" "), moveTimes: tokens.map((_, i) => i * 100),
      elapsedMs: (tokens.length - 1) * 100, phaseSplits: [],
    });
    const grouped = malformed("grouped", groupedMoves);
    const punctuation = malformed("punctuation", punctuationMoves);
    const formatted = { ...full, id: "formatted", solution: moves.map(move => "(" + move.replace(/'/g, "’") + "),").join(" \t") };
    for (const entry of [grouped, punctuation, formatted]) {
      expect(isSolvedAnyOrientation(applyFastMoves(stateFromScramble(input), entry.solution))).toBe(true);
    }
    localStorage.clear();
    try {
      importSolveHistory({ entries: [full, grouped, punctuation, formatted] });
      const restored = readSolveHistory();
      expect(restored).toHaveLength(4);
      const before = localStorage.getItem("cfop-solve-history-v1");
      for (const entry of [grouped, punctuation]) {
        const row = restored.find(value => value.id === entry.id)!;
        expect(row.moveTimes).toEqual(entry.moveTimes);
        expect.soft(collectCaseSamples([row], catalog)).toEqual([]);
      }
      const canonical = restored.find(value => value.id === "complete")!;
      const aliases = restored.find(value => value.id === "formatted")!;
      expect.soft(collectCaseSamples([aliases], catalog)).toEqual(collectCaseSamples([canonical], catalog));
      expect.soft(collectCaseSamples(restored, catalog)).toHaveLength(4);
      expect(localStorage.getItem("cfop-solve-history-v1")).toBe(before);
    } finally {
      localStorage.clear();
    }
  });

  it("does not recommend an unresolved PLL based on a trace that never completed", () => {
    const catalog = {
      oll: CFOP_CATALOG.filter(item => item.family === "oll"),
      pll: CFOP_CATALOG.filter(item => item.family === "pll"),
    };
    const oll = catalog.oll.find(item => item.id === "OLL-26")!;
    const pll = catalog.pll.find(item => item.id === "PLL-T")!;
    const completeMoves = parseFastMoves(["F R D", "R U R'", oll.algorithm, pll.algorithm].join(" "));
    const solution = completeMoves.join(" ");
    const input = invertAlgorithm(solution);
    const completeTimes = completeMoves.map((_, index) => index * 100);
    const marks = deriveMarks(input, completeMoves)!;
    const full: SolveHistoryEntry = {
      id: "complete", createdAt: Date.now() - 1000, elapsedMs: completeTimes.at(-1)!, inspectionMs: 0,
      input, inputKind: "scramble", moves: completeMoves.length, solution, penalty: "none", moveTimes: completeTimes,
      note: "", tags: [], phaseSplits: marksToSplits(marks, completeTimes), eventId: "333", source: "smartcube",
    };
    const moves = full.solution.split(" ").slice(0, -1);
    const moveTimes = full.moveTimes!.slice(0, -1);
    const elapsedMs = moveTimes.at(-1)!;
    const incomplete = { ...full, id: "incomplete", solution: moves.join(" "), moves: moves.length, moveTimes, elapsedMs,
      phaseSplits: full.phaseSplits.map(split => split.phase === "PLL" ? {
        ...split, markedAtMs: elapsedMs, elapsedMs: elapsedMs - full.phaseSplits[2].markedAtMs,
      } : split) };
    expect(isSolvedAnyOrientation(applyFastMoves(stateFromScramble(incomplete.input), incomplete.solution))).toBe(false);
    const complete = collectCaseSamples([full], catalog);
    expect(complete.some(sample => sample.family === "pll")).toBe(true);
    const video = { ...full, source: "video" as const };
    expect(collectCaseSamples([video], catalog)).toEqual([]);
    const newestVideos = Array.from({ length: 150 }, (_, index) => ({ ...video, id: "v" + index, createdAt: full.createdAt + index + 1 }));
    expect(collectCaseSamples([...newestVideos, full], catalog)).toEqual(complete);
    expect(deriveMarks(incomplete.input, moves)).toBeNull();
    expect(collectCaseSamples([incomplete], catalog)).toEqual([]);
    expect(collectCaseSamples([{ ...incomplete, phaseSplits: [] }], catalog)).toEqual([]);
    expect(collectCaseSamples([{ ...full, phaseSplits: [] }], catalog)).toEqual(complete);
  });
});
