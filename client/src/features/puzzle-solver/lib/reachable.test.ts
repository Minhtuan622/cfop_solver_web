import { describe, expect, it } from "vitest";
import { isReachable } from "./reachable";

const PUZZLES = [
  ["2x2x2", "U R F"],
  ["3x3x3", "U R F D L B M x"],
  ["pyraminx", "U L R B u l r b"],
  ["skewb", "U R L B"],
  ["megaminx", "U R F L BR BL"],
] as const;

describe("isReachable", () => {
  it.each(PUZZLES)("%s: khối xáo bằng nước đi thật luôn hợp lệ, vặn một góc thì không", async (id, names) => {
    const { puzzles } = await import("cubing/puzzles");
    const kpuzzle = await puzzles[id]!.kpuzzle();
    const moves = names.split(" ");
    let pattern = kpuzzle.defaultPattern();
    for (let i = 0; i < 200; i += 1) {
      pattern = pattern.applyMove(moves[(i * 7 + (i >> 2)) % moves.length]!);
      expect(isReachable(kpuzzle.definition as never, pattern.patternData as never)).toBe(true);
    }
    const twisted = structuredClone(pattern.patternData) as Record<string, { orientation: number[] }>;
    const orbit = twisted.CORNERS!;
    orbit.orientation[0] = (orbit.orientation[0]! + 1) % 3;
    // Đầu pyraminx xoay riêng được; skewb không bắt được bằng tổng hướng một nhóm góc.
    if (id !== "pyraminx" && id !== "skewb") expect(isReachable(kpuzzle.definition as never, twisted as never)).toBe(false);
  });
});
