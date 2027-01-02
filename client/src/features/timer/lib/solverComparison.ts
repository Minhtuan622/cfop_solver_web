import { scrambledState, wcaFaceColor } from "@/lib/scrambleOrientation";
import { solveInBrowser, type SolverResult } from "@/lib/solverRuntime";
import type { SplitPhase } from "@/lib/solveHistory";
import { mergeTurns } from "./solveAnalysis";

export type SolverComparison = {
  phases: Record<SplitPhase, number>;
  total: number;
};

const groupOf = (name: string): SplitPhase =>
  name === "cross" ? "Cross" : name.startsWith("f2l") ? "F2L" : name === "oll" ? "OLL" : "PLL";

export function comparisonFromResult(result: SolverResult): SolverComparison {
  const groups: Record<SplitPhase, string[]> = { Cross: [], F2L: [], OLL: [], PLL: [] };
  for (const phase of result.phases) groups[groupOf(phase.name)].push(...phase.moves);
  const count = (moves: string[]) => mergeTurns(moves, moves.map((_, index) => index)).length;
  const phases = {
    Cross: count(groups.Cross),
    F2L: count(groups.F2L),
    OLL: count(groups.OLL),
    PLL: count(groups.PLL),
  };
  return { phases, total: count(Object.values(groups).flat()) };
}

/** `face` là mặt cross của lượt giải, đọc theo cách cầm scramble (U trắng, F xanh). */
export async function compareWithSolver(scramble: string, face: string): Promise<SolverComparison> {
  const result = await solveInBrowser(
    "state",
    scrambledState(scramble),
    wcaFaceColor(face),
    "cross",
    {},
    "oll_pll"
  );
  return comparisonFromResult(result);
}
