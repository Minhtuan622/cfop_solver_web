import { describe, expect, it } from "vitest";
import { applyFastMoves, stateFromScramble } from "@/lib/fastCube";
import { autoThreshold, segmentMotion } from "./motionSegments";
import { searchMoves, type Observation } from "./moveSearch";
import { stickerChange } from "./reconstructVideo";

const observe = (state: string, hidden: readonly number[] = []): Observation => ({
  letters: Array.from({ length: 27 }, (_, index) => (hidden.includes(index) ? null : state[index])),
});

/** Chia lời giải thành các nhóm move, quan sát trạng thái sau mỗi nhóm (như các lần khối đứng yên trong video). */
function observationsFor(start: string, groups: readonly string[], hidden: readonly number[] = []) {
  let state = start;
  return groups.map(group => {
    state = applyFastMoves(state, group);
    return observe(state, hidden);
  });
}

const flat = (steps: { moves: string[] }[]) => steps.map(step => step.moves.join(" "));

describe("segmentMotion", () => {
  it("splits still stretches and motion runs", () => {
    const energies = [0, 0.1, 0, 9, 8, 7, 0.2, 0.1, 0.1, 6, 7, 6, 0.3, 0.2, 0.1];
    const result = segmentMotion(energies, { threshold: 1 });
    expect(result.stills.map(still => [still.from, still.to])).toEqual([
      [0, 2],
      [6, 8],
      [12, 14],
    ]);
    expect(result.runs).toEqual([
      { from: 3, to: 5 },
      { from: 9, to: 11 },
    ]);
  });
  it("can smooth out a single-frame spike and a single-frame lull", () => {
    const energies = [0, 0, 0.1, 5, 0.1, 0.1, 9, 8, 0.1, 7, 8, 9, 0.2, 0.1, 0.1];
    const result = segmentMotion(energies, { threshold: 1, smooth: true });
    expect(result.runs).toEqual([{ from: 6, to: 11 }]);
  });
  it("treats a weak burst as noise rather than a move", () => {
    const energies = [0, 0.1, 0.1, 1.5, 1.2, 0.1, 0.1, 9, 8, 0.1, 0.1];
    const result = segmentMotion(energies, { threshold: 1, peakFactor: 2 });
    expect(result.runs).toEqual([{ from: 7, to: 8 }]);
    expect(result.stills).toHaveLength(2);
  });
  it("picks the quietest frame of a still stretch as representative", () => {
    const result = segmentMotion([0, 0.5, 0.05, 0.05, 0.4, 7, 8, 7, 0.3, 0.02, 0.02, 0.3], { threshold: 1 });
    expect(result.stills[1].representative).toBe(9);
  });
  it("derives a threshold between the floor and the motion level", () => {
    const energies = [...Array(60).fill(0.2), ...Array(30).fill(8)];
    const threshold = autoThreshold(energies);
    expect(threshold).toBeGreaterThan(0.2);
    expect(threshold).toBeLessThan(4);
  });
});

describe("stickerChange", () => {
  const read = (rgb: [number, number, number]) => Array.from({ length: 27 }, () => ({ rgb, occluded: false }));
  it("is near zero for the same colours and large for different ones", () => {
    expect(stickerChange(read([200, 30, 30]), read([200, 30, 30]))).toBe(0);
    expect(stickerChange(read([200, 30, 30]), read([30, 30, 200]))).toBeGreaterThan(30);
  });
  it("treats a lost cube as motion", () => {
    expect(stickerChange(read([1, 1, 1]), null)).toBeGreaterThan(10);
  });
});

describe("searchMoves", () => {
  const scramble = "R U R' U' F2 D L2 B' R2 U2 F L' D2 R F' U B2 L";
  const start = stateFromScramble(scramble);

  it("recovers face turns from the visible stickers", () => {
    const groups = ["R'", "U'", "F'", "L", "D2"];
    const steps = searchMoves(start, observationsFor(start, groups), { maxMoves: groups.map(() => 1), goodEnough: 0.5 });
    expect(flat(steps)).toEqual(groups);
  });

  it("finds rotations and wide moves", () => {
    const groups = ["x", "R'", "r", "U2", "y'"];
    const steps = searchMoves(start, observationsFor(start, groups), { maxMoves: groups.map(() => 1) });
    expect(flat(steps)).toEqual(groups);
  });

  it("splits a run of two moves and tolerates hidden stickers", () => {
    const steps = searchMoves(start, observationsFor(start, ["R U", "F'", "L D'"], [20, 21, 25]), { maxMoves: [2, 1, 2] });
    expect(flat(steps).join(" ")).toBe("R U F' L D'");
  });

  it("uses the solved ending to fill in a run it could not see", () => {
    const easy = stateFromScramble("R U F");
    const hidden: Observation = { letters: Array<string | null>(27).fill(null) };
    const steps = searchMoves(easy, [observe(applyFastMoves(easy, "F'")), hidden], { maxMoves: [1, 2] });
    expect(flat(steps).join(" ")).toBe("F' U' R'");
  });

  it("reports a margin and a mismatch count per step", () => {
    const groups = ["R"];
    const [step] = searchMoves(start, observationsFor(start, groups), { maxMoves: [1] });
    expect(step.mismatch).toBe(0);
    expect(step.margin).toBeGreaterThan(0);
  });
});
