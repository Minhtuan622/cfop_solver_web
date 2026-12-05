import type { TimerEventId } from "@/lib/timerEvents";
import type { PuzzleId } from "@/features/puzzle-3d/lib/puzzleIds";

export type OtherPuzzleId = "222" | "pyram" | "skewb" | "minx" | "clock" | "sq1" | "333fm" | "333roux" | "333lbl" | "222lbl" | "444red" | "444yau" | "444hoya" | "444bld" | "555red" | "555yau" | "555hoya" | "555bld" | "666red" | "666yau" | "666hoya" | "666bld" | "777red" | "777yau" | "777hoya" | "777bld";

export type OtherPuzzleInfo = {
  eventId: TimerEventId;
  scrambleEventId: TimerEventId;
  inPicker: boolean;
  puzzle: PuzzleId;
  labelKey: string;
  /** Chỉ nhập bằng scramble (không có chế độ tô màu). */
  scrambleOnly?: boolean;
};

export const OTHER_PUZZLES: Record<OtherPuzzleId, OtherPuzzleInfo> = {
  "222": { eventId: "222", scrambleEventId: "222", inPicker: true, puzzle: "2x2x2", labelKey: "otherPuzzles.puzzle.222" },
  pyram: { eventId: "pyram", scrambleEventId: "pyram", inPicker: true, puzzle: "pyraminx", labelKey: "otherPuzzles.puzzle.pyram" },
  skewb: { eventId: "skewb", scrambleEventId: "skewb", inPicker: true, puzzle: "skewb", labelKey: "otherPuzzles.puzzle.skewb" },
  minx: { eventId: "minx", scrambleEventId: "minx", inPicker: true, puzzle: "megaminx", labelKey: "otherPuzzles.puzzle.minx" },
  clock: { eventId: "clock", scrambleEventId: "clock", inPicker: true, puzzle: "clock", labelKey: "otherPuzzles.puzzle.clock" },
  sq1: { eventId: "sq1", scrambleEventId: "sq1", inPicker: true, puzzle: "square1", labelKey: "otherPuzzles.puzzle.sq1", scrambleOnly: true },
  "333roux": { eventId: "333", scrambleEventId: "333", inPicker: true, puzzle: "3x3x3", labelKey: "otherPuzzles.puzzle.333roux" },
  "333lbl": { eventId: "333", scrambleEventId: "333", inPicker: true, puzzle: "3x3x3", labelKey: "otherPuzzles.puzzle.333lbl" },
  "222lbl": { eventId: "222", scrambleEventId: "222", inPicker: true, puzzle: "2x2x2", labelKey: "otherPuzzles.puzzle.222lbl" },
  "444red": { eventId: "444", scrambleEventId: "444", inPicker: true, puzzle: "4x4x4", labelKey: "otherPuzzles.puzzle.444red" },
  "444yau": { eventId: "444", scrambleEventId: "444", inPicker: true, puzzle: "4x4x4", labelKey: "otherPuzzles.puzzle.444yau" },
  "444hoya": { eventId: "444", scrambleEventId: "444", inPicker: true, puzzle: "4x4x4", labelKey: "otherPuzzles.puzzle.444hoya" },
  "444bld": { eventId: "444bf", scrambleEventId: "444", inPicker: true, puzzle: "4x4x4", labelKey: "otherPuzzles.puzzle.444bld" },
  "555red": { eventId: "555", scrambleEventId: "555", inPicker: true, puzzle: "5x5x5", labelKey: "otherPuzzles.puzzle.555red" },
  "555yau": { eventId: "555", scrambleEventId: "555", inPicker: true, puzzle: "5x5x5", labelKey: "otherPuzzles.puzzle.555yau" },
  "555hoya": { eventId: "555", scrambleEventId: "555", inPicker: true, puzzle: "5x5x5", labelKey: "otherPuzzles.puzzle.555hoya" },
  "555bld": { eventId: "555bf", scrambleEventId: "555", inPicker: true, puzzle: "5x5x5", labelKey: "otherPuzzles.puzzle.555bld" },
  "666red": { eventId: "666", scrambleEventId: "666", inPicker: true, puzzle: "6x6x6", labelKey: "otherPuzzles.puzzle.666red" },
  "666yau": { eventId: "666", scrambleEventId: "666", inPicker: true, puzzle: "6x6x6", labelKey: "otherPuzzles.puzzle.666yau" },
  "666hoya": { eventId: "666", scrambleEventId: "666", inPicker: true, puzzle: "6x6x6", labelKey: "otherPuzzles.puzzle.666hoya" },
  "666bld": { eventId: "666", scrambleEventId: "666", inPicker: true, puzzle: "6x6x6", labelKey: "otherPuzzles.puzzle.666bld" },
  "777red": { eventId: "777", scrambleEventId: "777", inPicker: true, puzzle: "7x7x7", labelKey: "otherPuzzles.puzzle.777red" },
  "777yau": { eventId: "777", scrambleEventId: "777", inPicker: true, puzzle: "7x7x7", labelKey: "otherPuzzles.puzzle.777yau" },
  "777hoya": { eventId: "777", scrambleEventId: "777", inPicker: true, puzzle: "7x7x7", labelKey: "otherPuzzles.puzzle.777hoya" },
  "777bld": { eventId: "777", scrambleEventId: "777", inPicker: true, puzzle: "7x7x7", labelKey: "otherPuzzles.puzzle.777bld" },
  "333fm": { eventId: "333fm", scrambleEventId: "333", inPicker: false, puzzle: "3x3x3", labelKey: "otherPuzzles.puzzle.333fm" },
};

const PICKER_ORDER: OtherPuzzleId[] = ["333lbl", "333roux", "222lbl", "222", "444red", "444yau", "444hoya", "444bld", "555red", "555yau", "555hoya", "555bld", "666red", "666yau", "666hoya", "666bld", "777red", "777yau", "777hoya", "777bld", "pyram", "skewb", "minx", "clock", "sq1", "333fm"];
export const OTHER_PUZZLE_IDS = PICKER_ORDER.filter(id => OTHER_PUZZLES[id].inPicker);

/** 5×5, 6×6 và 7×7 giải bằng engine `features/beginner/lib/bigCube`. */
export const isBigCubePuzzle = (puzzle: OtherPuzzleId) => /^(555|666|777)(red|yau|hoya|bld)$/.test(puzzle);
export const bigCubeSize = (puzzle: OtherPuzzleId): BigCubeSize => (puzzle.startsWith("777") ? 7 : puzzle.startsWith("666") ? 6 : 5);
export type BigCubeSize = 5 | 6 | 7;

// Đủ cho scramble WCA 7×7 (100 nước, có 3Rw, 3Uw…: khoảng 330 đến 410 ký tự).
export const MAX_SCRAMBLE_LENGTH = 600;

// Puzzles that are solved by a named method, stage by stage, instead of by one
// shortest-solution search.
const METHOD_PUZZLES: readonly OtherPuzzleId[] = ["333lbl", "333roux", "222lbl", "222", "444red", "444yau", "444hoya", "444bld", "555red", "555yau", "555hoya", "555bld", "666red", "666yau", "666hoya", "666bld", "777red", "777yau", "777hoya", "777bld", "pyram", "skewb", "clock", "minx", "sq1"];
export function hasMethodPhases(puzzle: OtherPuzzleId) {
  return METHOD_PUZZLES.includes(puzzle);
}

export type PuzzleSolveErrorCode =
  | "empty"
  | "too-long"
  | "invalid-scramble"
  | "invalid-state"
  | "solver-failed";

export class PuzzleSolveError extends Error {
  constructor(
    readonly code: PuzzleSolveErrorCode,
    message?: string
  ) {
    super(message ?? code);
    this.name = "PuzzleSolveError";
  }
}

/** `note`: dòng ghi nhớ (memo) hiện dưới tên giai đoạn, dùng cho BLD. */
export type SolutionPhase = { name: string; moves: string[]; note?: string };

export type PuzzleSolveResult = {
  scramble: string;
  solution: string;
  moves: number;
  phases?: SolutionPhase[];
};

export type SolveEngine = {
  solveWithPhases?(
    puzzle: OtherPuzzleId,
    scramble: string
  ): Promise<{ solution: string; phases?: SolutionPhase[] }>;
  solve(puzzle: OtherPuzzleId, scramble: string): Promise<string>;
};

export function normalizeScramble(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

export function countMoves(algorithm: string) {
  const text = algorithm.trim();
  return text ? text.split(/\s+/).length : 0;
}

type SearchModule = typeof import("cubing/search");
type SolverFn = (pattern: Parameters<SearchModule["solvePyraminx"]>[0]) => ReturnType<SearchModule["solvePyraminx"]>;

export function pickSolver(search: SearchModule, puzzle: OtherPuzzleId): SolverFn {
  if (puzzle === "222") return search.experimentalSolve2x2x2;
  if (puzzle === "333fm")
    return search.experimentalSolve3x3x3IgnoringCenters;
  if (puzzle === "pyram") return search.solvePyraminx;
  if (puzzle === "minx") return search.solveMegaminx;
  return search.solveSkewb;
}

export function invertAlgorithm(algorithm: string, options: { fifthTurns?: boolean } = {}) {
  return normalizeScramble(algorithm)
    .split(" ")
    .filter(Boolean)
    .reverse()
    .map(move =>
      move.endsWith("++")
        ? `${move.slice(0, -2)}--`
        : move.endsWith("--")
          ? `${move.slice(0, -2)}++`
          : move.endsWith("'")
            ? move.slice(0, -1)
            : move.endsWith("2") && !options.fifthTurns
              ? move
              : `${move}'`
    )
    .join(" ");
}

export const cubingEngine: SolveEngine = {
  async solveWithPhases(puzzle, scramble) {
    if (puzzle === "clock") {
      const { dialsFromScramble, solveClockDialsWithPhases } = await import("./clockEngine");
      let dials: number[];
      try {
        dials = await dialsFromScramble(scramble);
      } catch (error) {
        throw new PuzzleSolveError("invalid-scramble", String(error));
      }
      const found = await solveClockDialsWithPhases(dials);
      if (!found) throw new PuzzleSolveError("solver-failed");
      return found;
    }
    if (puzzle === "sq1") {
      const { solveSquareOneScramble, SquareOneStateError, SquareOneUnavailableError } = await import(
        "./squareOneEngine"
      );
      try {
        return await solveSquareOneScramble(scramble);
      } catch (error) {
        if (error instanceof SquareOneStateError)
          throw new PuzzleSolveError("invalid-scramble", String(error));
        if (error instanceof SquareOneUnavailableError) throw new PuzzleSolveError("solver-failed", String(error));
        if (/parse|syntax|unknown|invalid|move/i.test(String(error)))
          throw new PuzzleSolveError("invalid-scramble", String(error));
        throw error;
      }
    }
    if (puzzle === "minx") {
      const { solveMegaminxLayers } = await import("./megaminxEngine");
      const { MinxUnavailableError } = await import("./megaminxSolver");
      try {
        return await solveMegaminxLayers(null, scramble);
      } catch (error) {
        if (error instanceof MinxUnavailableError) return { solution: await cubingEngine.solve(puzzle, scramble) };
        if (/parse|syntax|unknown|invalid|move/i.test(String(error)))
          throw new PuzzleSolveError("invalid-scramble", String(error));
        throw error;
      }
    }
    if (puzzle === "333lbl") {
      const [{ stateFromScramble }, { solveBeginner }] = await Promise.all([
        import("@/lib/fastCube"),
        import("@/features/beginner/lib/lblSolver"),
      ]);
      let state: string;
      try {
        state = stateFromScramble(scramble);
      } catch (error) {
        throw new PuzzleSolveError("invalid-scramble", String(error));
      }
      const result = solveBeginner(state);
      return { solution: result.moves.join(" "), phases: result.phases };
    }
    if (puzzle === "222lbl") {
      const [{ stateFromScramble }, { solveTwoByTwoBeginner }] = await Promise.all([
        import("@/lib/fastCube"),
        import("@/features/beginner/lib/twoByTwoBeginner"),
      ]);
      let state: string;
      try {
        state = stateFromScramble(scramble);
      } catch (error) {
        throw new PuzzleSolveError("invalid-scramble", String(error));
      }
      const result = solveTwoByTwoBeginner(state);
      return { solution: result.moves.join(" "), phases: result.phases };
    }
    if (isBigCubePuzzle(puzzle)) {
      const size = bigCubeSize(puzzle);
      try {
        if (puzzle.endsWith("bld")) {
          const { solveBigCubeBldScramble } = await import("@/features/beginner/lib/bigCube/bigCubeBld");
          const result = await solveBigCubeBldScramble(size, scramble);
          return { solution: result.moves.join(" "), phases: result.phases };
        }
        const { solveBigCubeMethodScramble } = await import("@/features/beginner/lib/bigCube/bigCubeSolver");
        const method = puzzle.endsWith("yau") ? "yau" : puzzle.endsWith("hoya") ? "hoya" : "red";
        const result = await solveBigCubeMethodScramble(size, method, scramble);
        return { solution: result.moves.join(" "), phases: result.phases };
      } catch (error) {
        if (/Nước đi không hợp lệ|empty/.test(String(error))) throw new PuzzleSolveError("invalid-scramble", String(error));
        throw error;
      }
    }
    if (puzzle === "444bld") {
      const { solveFourByFourBldScramble } = await import("@/features/beginner/lib/fourByFourBld");
      const { FourByFourScrambleError } = await import("@/features/beginner/lib/fourByFourReduction");
      try {
        const result = await solveFourByFourBldScramble(scramble);
        return { solution: result.moves.join(" "), phases: result.phases };
      } catch (error) {
        if (error instanceof FourByFourScrambleError) throw new PuzzleSolveError("invalid-scramble", String(error));
        throw error;
      }
    }
    if (puzzle === "444yau" || puzzle === "444hoya") {
      const { solveFourByFourMethodScramble } = await import("@/features/beginner/lib/fourByFourYauHoya");
      const { FourByFourScrambleError } = await import("@/features/beginner/lib/fourByFourReduction");
      try {
        const result = await solveFourByFourMethodScramble(puzzle === "444yau" ? "yau" : "hoya", scramble);
        return { solution: result.moves.join(" "), phases: result.phases };
      } catch (error) {
        if (error instanceof FourByFourScrambleError) throw new PuzzleSolveError("invalid-scramble", String(error));
        throw error;
      }
    }
    if (puzzle === "444red") {
      const { solveFourByFourScramble, FourByFourScrambleError } = await import(
        "@/features/beginner/lib/fourByFourReduction"
      );
      try {
        const result = await solveFourByFourScramble(scramble);
        return { solution: result.moves.join(" "), phases: result.phases };
      } catch (error) {
        if (error instanceof FourByFourScrambleError) throw new PuzzleSolveError("invalid-scramble", String(error));
        throw error;
      }
    }
    if (puzzle !== "333roux") {
      if (!hasMethodPhases(puzzle)) throw new PuzzleSolveError("solver-failed");
      const { solveWithMethod } = await import("./methods");
      const { MethodUnavailableError } = await import("./methodSolver");
      try {
        const phases = await solveWithMethod(puzzle as "222" | "pyram" | "skewb", scramble, null);
        return { solution: phases.flatMap(phase => phase.moves).join(" "), phases };
      } catch (error) {
        // A scramble the method cannot handle (for example a 2x2 that turns the
        // fixed corner) still gets the shortest solution.
        if (!(error instanceof MethodUnavailableError)) {
          if (/parse|syntax|unknown|invalid|move/i.test(String(error)))
            throw new PuzzleSolveError("invalid-scramble", String(error));
          throw error;
        }
        return { solution: await cubingEngine.solve(puzzle, scramble) };
      }
    }
    const { solveRouxScramble } = await import("@/features/roux/lib/rouxEngine");
    try {
      const result = await solveRouxScramble(scramble);
      return { solution: result.moves.join(" "), phases: result.phases };
    } catch (error) {
      throw new PuzzleSolveError(
        /parse|syntax|unknown|invalid|move/i.test(String(error)) ? "invalid-scramble" : "solver-failed",
        String(error)
      );
    }
  },
  async solve(puzzle, scramble) {
    if (puzzle === "sq1") return (await cubingEngine.solveWithPhases!(puzzle, scramble)).solution;
    if (puzzle === "clock") {
      const { dialsFromScramble, solveClockDials } = await import("./clockEngine");
      let dials: number[];
      try {
        dials = await dialsFromScramble(scramble);
      } catch (error) {
        throw new PuzzleSolveError("invalid-scramble", String(error));
      }
      const solution = await solveClockDials(dials);
      if (solution === null) throw new PuzzleSolveError("solver-failed");
      return solution;
    }
    const [{ Alg }, { puzzles }, search] = await Promise.all([
      import("cubing/alg"),
      import("cubing/puzzles"),
      import("cubing/search"),
    ]);
    const kpuzzleId = OTHER_PUZZLES[puzzle].puzzle as "2x2x2" | "3x3x3" | "pyraminx" | "skewb" | "megaminx";
    const kpuzzle = await puzzles[kpuzzleId].kpuzzle();
    let pattern;
    try {
      pattern = kpuzzle.defaultPattern().applyAlg(new Alg(scramble));
    } catch (error) {
      throw new PuzzleSolveError("invalid-scramble", String(error));
    }
    return (await pickSolver(search, puzzle)(pattern)).toString();
  },
};

export async function solveOtherPuzzle(
  puzzle: OtherPuzzleId,
  rawScramble: string,
  engine: SolveEngine = cubingEngine
): Promise<PuzzleSolveResult> {
  const scramble = normalizeScramble(rawScramble);
  if (!scramble) throw new PuzzleSolveError("empty");
  if (scramble.length > MAX_SCRAMBLE_LENGTH) throw new PuzzleSolveError("too-long");
  let solution: string;
  let phases: SolutionPhase[] | undefined;
  try {
    if (hasMethodPhases(puzzle) && engine.solveWithPhases) {
      const detailed = await engine.solveWithPhases(puzzle, scramble);
      solution = normalizeScramble(detailed.solution);
      phases = detailed.phases;
    } else solution = normalizeScramble(await engine.solve(puzzle, scramble));
  } catch (error) {
    if (error instanceof PuzzleSolveError) throw error;
    console.warn(`[puzzle-solve] ${puzzle} failed`, error);
    throw new PuzzleSolveError(
      /parse|syntax|unknown|invalid|move/i.test(String(error))
        ? "invalid-scramble"
        : "solver-failed",
      String(error)
    );
  }
  return { scramble, solution, moves: countMoves(solution), ...(phases ? { phases } : {}) };
}
