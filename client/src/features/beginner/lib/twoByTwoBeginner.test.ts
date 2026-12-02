import { describe, expect, it } from "vitest";
import { applyFastMoves, stateFromScramble } from "@/lib/fastCube";
import { cornersToFacelets, solveTwoByTwoBeginner } from "./twoByTwoBeginner";

const cornersSolved = (state: string) => {
  const solved = stateFromScramble("");
  return [0, 2, 6, 8].every(i => [0, 1, 2, 3, 4, 5].every(f => state[f * 9 + i] === solved[f * 9 + i]));
};

function random(seed: number, faces: string[], length = 14) {
  let value = seed;
  const next = () => (value = (value * 1103515245 + 12345) % 2147483648);
  const out: string[] = [];
  for (let i = 0; i < length; i += 1) {
    const face = faces[next() % faces.length]!;
    out.push(face + ["", "'", "2"][next() % 3]);
  }
  return out.join(" ");
}

describe("2×2 beginner solver", () => {
  it("giải scramble R U F ngẫu nhiên và chia đủ ba giai đoạn", () => {
    for (let seed = 1; seed <= 25; seed += 1) {
      const scramble = random(seed, ["R", "U", "F"]);
      const state = stateFromScramble(scramble);
      const result = solveTwoByTwoBeginner(state);
      expect(cornersSolved(applyFastMoves(state, result.moves.join(" ")))).toBe(true);
      expect(result.phases.map(p => p.name)).not.toContain("twoRotate");
    }
  });

  it("giải cả khi khối bị xoay (scramble có D, L, B và x y z)", () => {
    for (let seed = 40; seed <= 55; seed += 1) {
      const scramble = random(seed, ["R", "U", "F", "D", "L", "B", "x", "y", "z"]);
      const state = stateFromScramble(scramble);
      const result = solveTwoByTwoBeginner(state);
      expect(cornersSolved(applyFastMoves(state, result.moves.join(" ")))).toBe(true);
    }
  });

  it("khối đã giải thì không cần nước nào", () => {
    expect(solveTwoByTwoBeginner(stateFromScramble("")).moves).toEqual([]);
  });

  it("đổi pattern kpuzzle 2×2 sang sticker đúng", () => {
    const solved = { pieces: [0, 1, 2, 3, 4, 5, 6, 7], orientation: [0, 0, 0, 0, 0, 0, 0, 0] };
    expect(cornersToFacelets(solved)).toBe(stateFromScramble(""));
  });
});
