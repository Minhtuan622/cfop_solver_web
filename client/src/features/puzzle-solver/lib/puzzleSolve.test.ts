import { describe, expect, it } from "vitest";
import {
  MAX_SCRAMBLE_LENGTH,
  OTHER_PUZZLE_IDS,
  cubingEngine,
  PuzzleSolveError,
  countMoves,
  normalizeScramble,
  solveOtherPuzzle,
  type SolveEngine,
} from "./puzzleSolve";

const engine = (solution: string): SolveEngine => ({ solve: async () => solution });

describe("normalizeScramble and countMoves", () => {
  it("collapses whitespace", () => {
    expect(normalizeScramble("  R   U\n R' ")).toBe("R U R'");
  });

  it("counts one move per word", () => {
    expect(countMoves("R U' F2")).toBe(3);
    expect(countMoves("   ")).toBe(0);
  });
});

describe("solveOtherPuzzle", () => {
  it("returns the normalized scramble, the solution and its length", async () => {
    const result = await solveOtherPuzzle("222", " R  U R' ", engine("R U' R'  "));
    expect(result).toEqual({ scramble: "R U R'", solution: "R U' R'", moves: 3 });
  });

  it("passes the puzzle and the cleaned scramble to the engine", async () => {
    const calls: Array<[string, string]> = [];
    await solveOtherPuzzle("skewb", "R  L", {
      solve: async (puzzle, scramble) => {
        calls.push([puzzle, scramble]);
        return "L R";
      },
    });
    expect(calls).toEqual([["skewb", "R L"]]);
  });

  it("rejects empty and oversized scrambles before calling the engine", async () => {
    let called = false;
    const spy: SolveEngine = { solve: async () => ((called = true), "") };
    await expect(solveOtherPuzzle("222", "   ", spy)).rejects.toMatchObject({ code: "empty" });
    await expect(
      solveOtherPuzzle("222", "R ".repeat(MAX_SCRAMBLE_LENGTH), spy)
    ).rejects.toMatchObject({ code: "too-long" });
    expect(called).toBe(false);
  });

  it("classifies engine failures", async () => {
    await expect(
      solveOtherPuzzle("pyram", "Z", {
        solve: async () => {
          throw new Error("Unknown move: Z");
        },
      })
    ).rejects.toMatchObject({ code: "invalid-scramble" });
    await expect(
      solveOtherPuzzle("pyram", "R", {
        solve: async () => {
          throw new Error("worker crashed");
        },
      })
    ).rejects.toMatchObject({ code: "solver-failed" });
    await expect(
      solveOtherPuzzle("pyram", "R", {
        solve: async () => {
          throw new PuzzleSolveError("invalid-scramble");
        },
      })
    ).rejects.toBeInstanceOf(PuzzleSolveError);
  });
});

describe("Square-1", () => {
  it("is offered in the picker and solved in three phases", async () => {
    expect(OTHER_PUZZLE_IDS).toContain("sq1");
    const scramble = "(1,0)/ (2,5)/ (-3,-3)/ (3,0)/ (-5,4)/ (-1,0)/ (-3,0)/ (4,0)/ (5,0)/ (2,0)/";
    const result = await solveOtherPuzzle("sq1", scramble, cubingEngine);
    expect(result.phases?.map(phase => phase.name)).toEqual(["Cube Shape", "Separate Layers", "Permute"]);
    expect(result.solution.split(" ")).toHaveLength(result.moves);
    expect(result.moves).toBeGreaterThan(0);
  });

  it("reports a scramble that cuts through a corner as invalid", async () => {
    await expect(solveOtherPuzzle("sq1", "(2,0)/ (1,0)/", cubingEngine)).rejects.toMatchObject({
      code: "invalid-scramble",
    });
  });
});

describe("333lbl (phương pháp cơ bản)", () => {
  it("giải scramble theo giai đoạn và trả khối về trạng thái đã giải", async () => {
    const { applyFastMoves, SOLVED_FAST_STATE } = await import("@/lib/fastCube");
    const scramble = "R U R' U' F2 L D2 B' R2 U L' F";
    const result = await solveOtherPuzzle("333lbl", scramble);
    expect(result.phases?.map(phase => phase.name)[0]).toBe("lblFlip");
    expect(applyFastMoves(applyFastMoves(SOLVED_FAST_STATE, scramble), result.solution)).toBe(SOLVED_FAST_STATE);
  });

  it("scramble sai báo invalid-scramble", async () => {
    await expect(solveOtherPuzzle("333lbl", "R Q U")).rejects.toMatchObject({ code: "invalid-scramble" });
  });
});

describe("222lbl (2×2 cơ bản)", () => {
  it("giải theo ba giai đoạn", async () => {
    const { applyFastMoves, stateFromScramble } = await import("@/lib/fastCube");
    const scramble = "R U R' U' F2 R U2 F' R2 U'";
    const result = await solveOtherPuzzle("222lbl", scramble);
    expect(result.phases?.map(phase => phase.name)).toEqual(
      expect.arrayContaining(["twoLayer1", "twoOrient", "twoPermute"])
    );
    const solved = applyFastMoves(stateFromScramble(scramble), result.solution);
    for (const face of [0, 1, 2, 3, 4, 5])
      for (const index of [0, 2, 6, 8]) expect(solved[face * 9 + index]).toBe("URFDLB"[face]);
  });

  it("scramble sai báo invalid-scramble", async () => {
    await expect(solveOtherPuzzle("222lbl", "R Q U")).rejects.toMatchObject({ code: "invalid-scramble" });
  });
});

describe("444red (4×4 Reduction)", () => {
  it("giải theo center, cạnh rồi như 3×3", async () => {
    const { applyNxnMoves, nxnSolvedState } = await import("@/lib/nxnCube");
    const scramble = "R U R' F2 Rw U2 Fw' D L2 Uw B' Rw2 U F'";
    const result = await solveOtherPuzzle("444red", scramble);
    expect(result.phases?.map(phase => phase.name)).toEqual(
      expect.arrayContaining(["redCenters", "redEdges", "lblCorners"])
    );
    const solved = applyNxnMoves(4, applyNxnMoves(4, nxnSolvedState(4), scramble), result.solution);
    expect(solved).toBe(nxnSolvedState(4));
  }, 60_000);

  it("scramble sai báo invalid-scramble", async () => {
    await expect(solveOtherPuzzle("444red", "R Q U")).rejects.toMatchObject({ code: "invalid-scramble" });
  });
});

describe.each(["444yau", "444hoya"] as const)("%s (4×4 Yau / Hoya)", id => {
  it("giải được scramble và chia giai đoạn theo phương pháp", async () => {
    const { applyNxnMoves, nxnSolvedState } = await import("@/lib/nxnCube");
    const scramble = "R U R' F2 Rw U2 Fw' D L2 Uw B' Rw2 U F'";
    const result = await solveOtherPuzzle(id, scramble);
    const names = result.phases?.map(phase => phase.name) ?? [];
    expect(names).toEqual(
      expect.arrayContaining(id === "444yau" ? ["yauCenters2", "yauEdges"] : ["hoyaCenters4", "hoyaEdges"])
    );
    const solved = applyNxnMoves(4, applyNxnMoves(4, nxnSolvedState(4), scramble), result.solution);
    expect(solved).toBe(nxnSolvedState(4));
  }, 120_000);

  it("scramble sai báo invalid-scramble", async () => {
    await expect(solveOtherPuzzle(id, "R Q U")).rejects.toMatchObject({ code: "invalid-scramble" });
  });
});

describe("444bld (4×4 BLD)", () => {
  it("giải được scramble và chia giai đoạn kèm dòng ghi nhớ", async () => {
    const { applyNxnMoves, nxnSolvedState } = await import("@/lib/nxnCube");
    const scramble = "R U R' F2 Rw U2 Fw' D L2 Uw B' Rw2 U F'";
    const result = await solveOtherPuzzle("444bld", scramble);
    const names = result.phases?.map(phase => phase.name) ?? [];
    expect(names).toEqual(expect.arrayContaining(["bldWings", "bldCorners", "bldCenters"]));
    expect(result.phases?.find(phase => phase.name === "bldWings")?.note).toMatch(/:/);
    const solved = applyNxnMoves(4, applyNxnMoves(4, nxnSolvedState(4), scramble), result.solution);
    expect(solved).toBe(nxnSolvedState(4));
  }, 120_000);

  it("scramble sai báo invalid-scramble", async () => {
    await expect(solveOtherPuzzle("444bld", "R Q U")).rejects.toMatchObject({ code: "invalid-scramble" });
  });
});

describe.each([
  ["555red", ["redCenters", "redEdges"]],
  ["555yau", ["yauCenters2", "yauEdges"]],
  ["555hoya", ["hoyaCenters4", "hoyaEdges"]],
  ["555bld", ["bldWings", "bldCorners", "bldXCenters", "bldTCenters"]],
] as const)("%s (5×5)", (id, expected) => {
  it("giải được scramble và chia giai đoạn", async () => {
    const { applyNxnMoves, nxnSolvedState } = await import("@/lib/nxnCube");
    const scramble = "R U R' F2 Rw U2 Fw' D L2 Uw B' 3Rw2 U F' 3Uw D2 Lw' B2 R2 U'";
    const result = await solveOtherPuzzle(id, scramble);
    const names = result.phases?.map(phase => phase.name) ?? [];
    expect(names).toEqual(expect.arrayContaining(expected as unknown as string[]));
    const solved = applyNxnMoves(5, applyNxnMoves(5, nxnSolvedState(5), scramble), result.solution);
    expect(solved).toBe(nxnSolvedState(5));
    if (id === "555bld") expect(result.phases?.find(phase => phase.name === "bldWings")?.note).toMatch(/:/);
  }, 180_000);

  it("scramble sai báo invalid-scramble", async () => {
    await expect(solveOtherPuzzle(id, "R Q U")).rejects.toMatchObject({ code: "invalid-scramble" });
  });
});

describe.each([
  ["666red", ["redCenters", "redEdges"]],
  ["666yau", ["yauCenters2", "yauEdges"]],
  ["666hoya", ["hoyaCenters4", "hoyaEdges"]],
  ["666bld", ["bldWings", "bldCorners", "bldCenters"]],
] as const)("%s (6×6)", (id, expected) => {
  it("giải được scramble và chia giai đoạn", async () => {
    const { applyNxnMoves, nxnSolvedState } = await import("@/lib/nxnCube");
    const scramble = "R U R' F2 Rw U2 Fw' D L2 Uw B' 3Rw2 U F' 3Uw D2 Lw' B2 R2 U'";
    const result = await solveOtherPuzzle(id, scramble);
    const names = result.phases?.map(phase => phase.name) ?? [];
    expect(names).toEqual(expect.arrayContaining(expected as unknown as string[]));
    const solved = applyNxnMoves(6, applyNxnMoves(6, nxnSolvedState(6), scramble), result.solution);
    expect(solved).toBe(nxnSolvedState(6));
    if (id === "666bld") expect(result.phases?.find(phase => phase.name === "bldWings")?.note).toMatch(/:/);
  }, 180_000);

  it("scramble sai báo invalid-scramble", async () => {
    await expect(solveOtherPuzzle(id, "R Q U")).rejects.toMatchObject({ code: "invalid-scramble" });
  });
});

describe.each([
  ["777red", ["redCenters", "redEdges"]],
  ["777yau", ["yauCenters2", "yauEdges"]],
  ["777hoya", ["hoyaCenters4", "hoyaEdges"]],
  ["777bld", ["bldWings", "bldMidges", "bldCorners", "bldCenters"]],
] as const)("%s (7×7)", (id, expected) => {
  it("giải được scramble và chia giai đoạn", async () => {
    const { applyNxnMoves, nxnSolvedState } = await import("@/lib/nxnCube");
    const scramble = "R U R' F2 Rw U2 Fw' D L2 Uw B' 3Rw2 U F' 3Uw D2 Lw' B2 R2 U' 2L F2 3Fw 3Lw' Dw2 3Bw";
    const result = await solveOtherPuzzle(id, scramble);
    const names = result.phases?.map(phase => phase.name) ?? [];
    expect(names).toEqual(expect.arrayContaining(expected as unknown as string[]));
    const solved = applyNxnMoves(7, applyNxnMoves(7, nxnSolvedState(7), scramble), result.solution);
    expect(solved).toBe(nxnSolvedState(7));
    if (id === "777bld") expect(result.phases?.find(phase => phase.name === "bldWings")?.note).toMatch(/:/);
  }, 180_000);

  it("scramble sai báo invalid-scramble", async () => {
    await expect(solveOtherPuzzle(id, "R Q U")).rejects.toMatchObject({ code: "invalid-scramble" });
  });
});

describe("độ dài scramble 7×7", () => {
  it("scramble 7×7 dài nhất app tự sinh vẫn dưới MAX_SCRAMBLE_LENGTH", async () => {
    const { fallbackScramble } = await import("@/lib/fallbackScrambles");
    for (let i = 0; i < 300; i += 1) expect(normalizeScramble(fallbackScramble("777")).length).toBeLessThanOrEqual(MAX_SCRAMBLE_LENGTH);
  });
});
