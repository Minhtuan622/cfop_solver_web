import { describe, expect, it } from "vitest";
import { applyFastMoves, SOLVED_FAST_STATE } from "@/lib/fastCube";
import { LBL_PHASE_NAMES, simplifyMoves, solveBeginner } from "./lblSolver";

function rng(seed: number) {
  let value = seed;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 2 ** 32;
  };
}

function randomScramble(random: () => number, length = 25) {
  const faces = ["U", "D", "R", "L", "F", "B"];
  const out: string[] = [];
  let last = "";
  while (out.length < length) {
    const face = faces[Math.floor(random() * 6)]!;
    if (face === last) continue;
    last = face;
    out.push(face + ["", "'", "2"][Math.floor(random() * 3)]);
  }
  return out.join(" ");
}

describe("bộ giải layer-by-layer", () => {
  it("khối đã giải chỉ cần lật rồi lật lại", () => {
    const solution = solveBeginner(SOLVED_FAST_STATE);
    expect(applyFastMoves(SOLVED_FAST_STATE, solution.moves.join(" "))).toBe(SOLVED_FAST_STATE);
  });

  it("giải 150 scramble ngẫu nhiên, đủ giai đoạn đúng thứ tự", () => {
    const random = rng(20260613);
    for (let index = 0; index < 150; index += 1) {
      const scramble = randomScramble(random);
      const start = applyFastMoves(SOLVED_FAST_STATE, scramble);
      const solution = solveBeginner(start);
      expect(applyFastMoves(start, solution.moves.join(" "))).toBe(SOLVED_FAST_STATE);
      const names = solution.phases.map(phase => phase.name);
      expect(names.every(name => (LBL_PHASE_NAMES as readonly string[]).includes(name))).toBe(true);
      expect(names[0]).toBe("lblFlip");
      expect(names[names.length - 1]).toBe("lblFlipBack");
      expect(solution.moves.length).toBeLessThan(260);
    }
  }, 120_000);

  it("simplifyMoves gộp và triệt tiêu nước liền nhau", () => {
    expect(simplifyMoves(["U", "U", "R", "R'", "U'"])).toEqual(["U"]);
    expect(simplifyMoves(["R", "U", "U'", "R'"])).toEqual([]);
  });
});
