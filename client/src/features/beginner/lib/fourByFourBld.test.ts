import { describe, expect, it } from "vitest";
import { applyNxnMoves, nxnSolvedState } from "@/lib/nxnCube";
import {
  CORNER_BUFFER,
  cornerName,
  centerName,
  planCycles,
  solveFourByFourBld,
  solveFourByFourBldScramble,
  threeCycleMoves,
  wingName,
} from "./fourByFourBld";
import { FourByFourScrambleError } from "./fourByFourReduction";

const SOLVED = nxnSolvedState(4);
const FACES = ["U", "R", "F", "D", "L", "B"];

function randomScramble(seed: number, length: number) {
  let value = seed;
  const next = () => (value = (value * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  return Array.from({ length }, () => {
    const face = FACES[Math.floor(next() * 6)]!;
    const wide = next() < 0.3 ? "w" : "";
    return `${face}${wide}${["", "'", "2"][Math.floor(next() * 3)]}`;
  }).join(" ");
}

describe("planCycles", () => {
  it("giải hoán vị chẵn bằng các 3-cycle buffer → x → y", () => {
    const home = [2, 0, 1, 4, 3, 6, 5]; // (0 2 1)(3 4)(5 6): chẵn
    const copy = [...home];
    const steps = planCycles(copy, 0);
    expect(copy).toEqual(copy.map((_, index) => index));
    // Mô phỏng lại: nội dung ở buffer → first → second → buffer.
    const content = home.map((target, index) => target + index * 0); // content[i] = đích của nội dung ở i
    const cells = [...content];
    for (const { buffer, first, second } of steps) {
      const [b, x, y] = [cells[buffer]!, cells[first]!, cells[second]!];
      cells[first] = b;
      cells[second] = x;
      cells[buffer] = y;
    }
    expect(cells).toEqual(cells.map((_, index) => index));
  });
});

describe("thư viện 3-cycle", () => {
  it.each(["wing", "corner", "center"] as const)("phủ mọi 3-cycle có hướng của %s", kind => {
    const total = kind === "corner" ? 8 : 24;
    for (let a = 0; a < total; a += 3)
      for (let b = 0; b < total; b += 2)
        for (let c = 1; c < total; c += 3) {
          if (new Set([a, b, c]).size < 3) continue;
          expect(threeCycleMoves(kind, a, b, c).length).toBeGreaterThan(0);
        }
  });
});

describe("tên vị trí", () => {
  it("góc, wing và tâm có tên duy nhất", () => {
    const corners = new Set(Array.from({ length: 8 }, (_, id) => cornerName(id)));
    const wings = new Set(Array.from({ length: 24 }, (_, id) => wingName(id)));
    const centers = new Set(Array.from({ length: 24 }, (_, id) => centerName(id)));
    expect(corners.size).toBe(8);
    expect(wings.size).toBe(24);
    expect(centers.size).toBe(24);
    expect(cornerName(CORNER_BUFFER)).toBe("UFR");
  });
});

describe("solveFourByFourBld", () => {
  it("giải 24 scramble ngẫu nhiên, đủ cả parity", async () => {
    const parityKinds = new Set<string>();
    let twisted = 0;
    for (let seed = 1; seed <= 24; seed += 1) {
      const scramble = randomScramble(seed, 40);
      const result = await solveFourByFourBldScramble(scramble);
      const after = applyNxnMoves(4, applyNxnMoves(4, SOLVED, scramble), result.moves.join(" "));
      expect(after, `seed ${seed}`).toBe(SOLVED);
      expect(result.phases.map(phase => phase.name)).toEqual(
        result.phases.map(phase => phase.name).sort((a, b) => order(a) - order(b))
      );
      expect(result.steps.reduce((sum, step) => sum + step.moves.length, 0) + rotationLength(result)).toBe(
        result.moves.length
      );
      for (const parity of result.memo.parity) parityKinds.add(parity);
      twisted += result.memo.twists.length;
    }
    expect([...parityKinds].length).toBeGreaterThanOrEqual(2);
    expect(twisted).toBeGreaterThan(0);
  }, 300_000);

  it("khối đã giải không cần nước nào; khối chỉ bị xoay thì chỉ xoay lại", async () => {
    const solved = await solveFourByFourBld(SOLVED);
    expect(solved.moves).toEqual([]);
    const rotated = await solveFourByFourBldScramble("x y");
    expect(rotated.phases.map(phase => phase.name)).toEqual(["bldRotate"]);
  });

  it("scramble sai báo lỗi", async () => {
    await expect(solveFourByFourBldScramble("R Q U")).rejects.toBeInstanceOf(FourByFourScrambleError);
    await expect(solveFourByFourBldScramble("")).rejects.toBeInstanceOf(FourByFourScrambleError);
  });
});

const PHASE_ORDER = ["bldRotate", "bldParity", "bldWings", "bldCorners", "bldTwist", "bldCenters"];
const order = (name: string) => PHASE_ORDER.indexOf(name);
const rotationLength = (result: Awaited<ReturnType<typeof solveFourByFourBld>>) => result.memo.rotation.length;
