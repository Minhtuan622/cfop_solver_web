import { nxnSolvedState } from "@/lib/nxnCube";
import { PuzzleSolveError, invertAlgorithm, type SolutionPhase } from "./puzzleSolve";

/** Mặt theo thứ tự chuỗi trạng thái của `nxnCube`: U R F D L B, mỗi mặt 16 nhãn dán. */
export const FOUR_FACES = ["U", "R", "F", "D", "L", "B"] as const;
export const FOUR_STATE_SIZE = 96;
const PER_COLOR = 16;

export const FOUR_SOLVED_STATE = nxnSolvedState(4);

/** Số nhãn dán của từng màu (U R F D L B). */
export function fourColorCounts(state: string): Record<string, number> {
  const counts: Record<string, number> = Object.fromEntries(FOUR_FACES.map(face => [face, 0]));
  for (const letter of state) if (letter in counts) counts[letter] += 1;
  return counts;
}

export function fourColorCountsMatch(state: string): boolean {
  if (state.length !== FOUR_STATE_SIZE) return false;
  const counts = fourColorCounts(state);
  return FOUR_FACES.every(face => counts[face] === PER_COLOR);
}

export type FourByFourStateSolution = { setup: string; solution: string; phases: SolutionPhase[] };

/** Giải 4×4 từ chuỗi 96 nhãn dán. Trạng thái không hợp lệ (đếm màu, góc, cạnh) báo `invalid-state`. */
export async function solveFourByFourState(
  state: string,
  method: "reduction" | "yau" | "hoya" | "bld" = "reduction"
): Promise<FourByFourStateSolution> {
  if (!fourColorCountsMatch(state)) throw new PuzzleSolveError("invalid-state");
  try {
    const found =
      method === "reduction"
        ? (await import("@/features/beginner/lib/fourByFourReduction")).solveFourByFour(state)
        : method === "bld"
          ? (await import("@/features/beginner/lib/fourByFourBld")).solveFourByFourBld(state)
          : await (await import("@/features/beginner/lib/fourByFourYauHoya")).solveFourByFourMethod(method, state);
    const solution = found.moves.join(" ");
    return { setup: invertAlgorithm(solution), solution, phases: found.phases };
  } catch {
    throw new PuzzleSolveError("invalid-state");
  }
}

/** Số nhãn dán mỗi màu của khối n×n (n²). */
export const cubeStateSize = (n: number) => 6 * n * n;

export function cubeColorCountsMatch(n: number, state: string): boolean {
  if (state.length !== cubeStateSize(n)) return false;
  const counts = fourColorCounts(state);
  return FOUR_FACES.every(face => counts[face] === n * n);
}

/** Giải khối 5×5, 6×6 hay 7×7 từ chuỗi 150, 216 hoặc 294 nhãn dán (Reduction, Yau, Hoya hoặc BLD). */
export async function solveBigCubeState(
  n: 5 | 6 | 7,
  state: string,
  method: "reduction" | "yau" | "hoya" | "bld" = "reduction"
): Promise<FourByFourStateSolution> {
  if (!cubeColorCountsMatch(n, state)) throw new PuzzleSolveError("invalid-state");
  try {
    const found =
      method === "bld"
        ? (await import("@/features/beginner/lib/bigCube/bigCubeBld")).solveBigCubeBld(n, state)
        : await (await import("@/features/beginner/lib/bigCube/bigCubeSolver")).solveBigCubeMethod(
            n,
            method === "reduction" ? "red" : method,
            state
          );
    const solution = found.moves.join(" ");
    return { setup: invertAlgorithm(solution), solution, phases: found.phases };
  } catch {
    throw new PuzzleSolveError("invalid-state");
  }
}

export const solveFiveByFiveState = (state: string, method: "reduction" | "yau" | "hoya" | "bld" = "reduction") =>
  solveBigCubeState(5, state, method);
