import { CFOP_CATALOG } from "@/features/cfop/lib/cfopCatalog";
import { invertAlgorithm, parseFastMoves } from "@/lib/fastCube";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import { deriveMarks, marksToSplits } from "@/features/timer/lib/solveMarks";

export const NOW = Date.UTC(2026, 11, 26);
export const catalog = {
  oll: CFOP_CATALOG.filter(item => item.family === "oll"),
  pll: CFOP_CATALOG.filter(item => item.family === "pll"),
};

export function fixture(id: string, ollId = "OLL-26", pllId = "PLL-T", slow = false): SolveHistoryEntry {
  const oll = catalog.oll.find(item => item.id === ollId)!;
  const pll = catalog.pll.find(item => item.id === pllId)!;
  const solution = parseFastMoves(["F R D", "R U R'", oll.algorithm, pll.algorithm].join(" ")).join(" ");
  const input = invertAlgorithm(solution);
  const moves = solution.split(" ");
  const marks = deriveMarks(input, moves)!;
  let clock = 0;
  const moveTimes = moves.map((_, i) => i === 0 ? 0 : (clock += slow && i >= marks.pairs[3] && i < marks.oll ? 500 : 100));
  return { id, createdAt: NOW - 1000, elapsedMs: clock, inspectionMs: 0, penalty: "none",
    input, inputKind: "scramble", moves: moves.length, solution, note: "", tags: [], phaseSplits: marksToSplits(marks, moveTimes),
    eventId: "333", source: "smartcube", moveTimes };
}

export function measuredEntries(now = NOW) {
  return [
    ...Array.from({ length: 3 }, (_, i) => fixture("target-" + i, "OLL-26", "PLL-T", true)),
    ...Array.from({ length: 3 }, (_, i) => fixture("peer-a-" + i, "OLL-27", "PLL-Ua")),
    ...Array.from({ length: 3 }, (_, i) => fixture("peer-b-" + i, "OLL-21", "PLL-H")),
  ].map(entry => ({ ...entry, createdAt: now - 1000 }));
}
