import { describe, expect, it, vi } from "vitest";
import { applyFastMoves, invertAlgorithm, SOLVED_FAST_STATE, stateFromScramble } from "@/lib/fastCube";
import { FLAG_BELOW } from "../lib/flaggedMoves";
import { enginePrediction } from "../lib/benchmarkPrediction";
import type { Rgb } from "../reader";
import { reconstructBlind } from "./blindReconstruct";
import { reconstructVideo, visibleDifference } from "./reconstructVideo";

const h = vi.hoisted(() => ({ reads: [] as Array<Array<{ rgb: [number, number, number]; occluded: boolean }> | null> }));

// Inject exact synthetic labels only at the image reader boundary. The actual
// motion segmentation, averaging, palette/clustering, opposite-pair inference,
// known/blind reconstruction and beam search all execute normally.
vi.mock("../reader", async importOriginal => ({
  ...await importOriginal<typeof import("../reader")>(),
  fitCubePose: (frame: { data: Uint8Array }) => h.reads[frame.data[0]] ? {
    pose: { yaw: -0.78, pitch: 0.5, roll: 0, u0: 0, v0: 0, depth: 8, focal: 100 }, score: 1,
  } : null,
  sampleVisibleStickers: (frame: { data: Uint8Array }) =>
    h.reads[frame.data[0]]!.map((sample, facelet) => ({ ...sample, facelet, point: { x: facelet, y: 0 } })),
}));

const COLORS: Record<string, Rgb> = {
  U: [235, 235, 235], R: [190, 30, 40], F: [30, 160, 70],
  D: [235, 215, 40], L: [240, 120, 30], B: [30, 70, 190],
};
const solution = ["B'", "D'", "L'", "F'", "U'", "R'"];
const scramble = invertAlgorithm(solution.join(" "));
const states = [stateFromScramble(scramble)];
for (const move of solution) states.push(applyFastMoves(states.at(-1)!, move));

const read = (state: string, visible = (_: number) => true) =>
  state.slice(0, 27).split("").map((letter, i) => ({ rgb: COLORS[letter], occluded: !visible(i) }));

async function reconstruct(reads: Array<ReturnType<typeof read> | null>, knownScramble = scramble) {
  h.reads = reads;
  const common = {
    fps: 30, frameCount: reads.length * 5,
    // Five frames per measured state; the actual engine detects the boundaries.
    readFrame: (i: number) => ({ width: 1, height: 1, data: Uint8Array.of(Math.floor(i / 5), 0, 0, 255) }),
  };
  return {
    known: await reconstructVideo({ ...common, scramble: knownScramble, inspection: "" }),
    blind: await reconstructBlind(common),
  };
}

describe("partial evidence comparison", () => {
  const look = (visible: readonly number[], changed = -1) => ({
    letters: Array.from({ length: 27 }, (_, i) => visible.includes(i) ? (i === changed ? "R" : "U") : null),
  });

  it("preserves positive differences, identical masks, nested masks and unknown disjoint views", () => {
    expect(visibleDifference(look([0, 1]), look([1, 2], 1))).toBe(1);
    expect(visibleDifference(look([0, 1]), look([0, 1]))).toBe(0);
    expect(visibleDifference(look([0, 1]), look([1]))).toBe(0);
    expect(visibleDifference(look([0]), look([1]))).toBeNull();
    expect(visibleDifference(look([0, 1]), look([1, 2]))).toBeNull();
    // An uncalibrated colour vocabulary keeps the previous overlap policy.
    expect(visibleDifference(look([0, 1]), look([1, 2]), false)).toBe(0);
    expect(visibleDifference(look([0]), look([1]), false)).toBeNull();
  });
});

describe("disjoint video observations", () => {
  it("preserves ordinary reconstruction when all measured observations agree with the true moves", async () => {
    expect(states.at(-1)).toBe(SOLVED_FAST_STATE);
    const results = await reconstruct(states.map(state => read(state)));
    for (const result of Object.values(results)) {
      expect(result.moves.map(move => move.move)).toEqual(solution);
      expect(result.moves.every(move => move.confidence >= FLAG_BELOW)).toBe(true);
      expect(result.runs).toBe(solution.length);
    }
    expect(results.blind.failure).toBeUndefined();
  });

  it("keeps actual motion when consecutive observations have no common readable stickers", async () => {
    const results = await reconstruct(states.map((state, i) =>
      i === 3 ? read(state, facelet => facelet < 14) :
      i === 4 ? read(state, facelet => facelet >= 14) : read(state)));
    for (const result of Object.values(results)) {
      // These independent known states actually differ by F'. The old merge
      // erased that transition, making the six-turn sequence unrecoverable.
      expect(result.moves.map(move => move.move)).toEqual(solution);
      expect(result.runs).toBe(solution.length);
      expect(result.moves[3].confidence).toBeLessThan(FLAG_BELOW);
      expect(applyFastMoves(states[0], result.moves.map(move => move.move).join(" "))).toBe(SOLVED_FAST_STATE);
    }
    expect(results.blind.failure).toBeUndefined();
  });

  it("keeps an actual turn when overlapping partial views share only one unchanged sticker", async () => {
    expect(states[3][4]).toBe(states[4][4]);
    expect(states[3]).not.toBe(states[4]);
    const results = await reconstruct(states.map((state, i) =>
      i === 3 ? read(state, facelet => facelet < 14) :
      i === 4 ? read(state, facelet => facelet >= 14 || facelet === 4) : read(state)));
    for (const result of Object.values(results)) {
      expect(result.runs).toBe(solution.length);
      expect(result.moves.map(move => move.move)).toEqual(solution);
      expect(result.moves[3].confidence).toBeLessThan(FLAG_BELOW);
      expect(applyFastMoves(states[0], result.moves.map(move => move.move).join(" "))).toBe(SOLVED_FAST_STATE);
    }
    expect(results.blind.failure).toBeUndefined();
  });

  it("allows no motion for complementary views of the same static state without hiding ambiguity", async () => {
    const reads = [
      ...states.slice(0, 3).map(state => read(state)),
      read(states[3], i => i < 14), read(states[3], i => i >= 14),
      ...states.slice(4).map(state => read(state)),
    ];
    const results = await reconstruct(reads);
    for (const result of Object.values(results)) {
      expect(result.runs).toBe(solution.length + 1);
      expect(result.moves.map(move => move.move)).toEqual(solution);
      expect(result.moves.slice(2, 4).some(move => move.confidence < FLAG_BELOW)).toBe(true);
      expect(result.moves.every(move => Number.isFinite(move.startMs) && Number.isFinite(move.endMs))).toBe(true);
    }
  });

  it("allows stationarity for complementary same-state observations with agreeing overlap", async () => {
    const reads = [
      ...states.slice(0, 3).map(state => read(state)),
      read(states[3], i => i <= 13), read(states[3], i => i >= 13),
      ...states.slice(4).map(state => read(state)),
    ];
    const results = await reconstruct(reads);
    for (const result of Object.values(results)) {
      expect(result.moves.map(move => move.move)).toEqual(solution);
      expect(result.runs).toBe(solution.length + 1);
      expect(result.moves.slice(2, 4).some(move => move.confidence < FLAG_BELOW)).toBe(true);
      expect(applyFastMoves(states[0], result.moves.map(move => move.move).join(" "))).toBe(SOLVED_FAST_STATE);
    }
  });

  it("does not invent a known turn from complementary solved views with an incomplete initial palette", async () => {
    const results = await reconstruct([
      read(SOLVED_FAST_STATE, i => i < 14),
      read(SOLVED_FAST_STATE, i => i >= 14 || i === 4),
      read(SOLVED_FAST_STATE),
    ], "");
    expect(results.known.moves).toEqual([]);
    expect(results.blind.moves).toEqual([]);
    expect(enginePrediction("known", results.known, { scramble: "", inspection: "" }).benchmark?.status).toBe("failed");
    expect(enginePrediction("blind", results.blind).benchmark?.status).toBe("failed");
  });

  it("does not turn complementary views of an already solved cube into a successful solve", async () => {
    const { blind } = await reconstruct([
      read(SOLVED_FAST_STATE, i => i < 9),
      read(SOLVED_FAST_STATE, i => i >= 9),
      read(SOLVED_FAST_STATE),
    ]);
    expect(blind.moves).toEqual([]);
    expect(enginePrediction("blind", blind).benchmark?.status).toBe("failed");
  });

  it("refuses an invented solve when a camera-sweep gap separates identical fully observed solved states", async () => {
    // A gap in visibility splits the motion segments without a layer turn;
    // the endpoint is retained separately even though all 27 stickers agree.
    const { blind } = await reconstruct([
      read(SOLVED_FAST_STATE),
      null,
      read(SOLVED_FAST_STATE, i => i < 9),
      null,
      read(SOLVED_FAST_STATE),
    ]);
    expect(blind).toMatchObject({ failure: "no-observed-turns", moves: [], scramble: "", stills: 2, runs: 1 });
    expect(enginePrediction("blind", blind).benchmark?.status).toBe("failed");
  });

  const partialFirst = (i: number) => i < 15 && i !== 8;
  const partialSecond = (i: number) => i >= 15 || i === 4 || i === 13;
  const shade = (samples: ReturnType<typeof read>, scale: number) => samples.map(sample => ({
    ...sample, rgb: sample.rgb.map(channel => Math.round(channel * scale)) as Rgb,
  }));

  it.each([false, true])("refuses a blind turn when complementary solved views only differ in visibility/shade (gap=%s)", async gap => {
    const first = shade(read(SOLVED_FAST_STATE, partialFirst), 0.96);
    const second = shade(read(SOLVED_FAST_STATE, partialSecond), 1.01);
    const reads = gap ? [first, null, second, null, read(SOLVED_FAST_STATE)] : [first, second, read(SOLVED_FAST_STATE)];
    const { known, blind } = await reconstruct(reads, "");
    expect(known.moves).toEqual([]);
    expect(blind).toMatchObject({ failure: "no-observed-turns", moves: [], scramble: "", stills: 2, runs: 1 });
    expect(enginePrediction("blind", blind).benchmark?.status).toBe("failed");
  });

  it("declines an indistinguishable hidden D turn rather than presenting an arbitrary inferred scramble", async () => {
    const hidden = stateFromScramble("D");
    expect(applyFastMoves(hidden, "D'")).toBe(SOLVED_FAST_STATE);
    const hiddenFirst = shade(read(hidden, partialFirst), 0.96);
    const staticFirst = shade(read(SOLVED_FAST_STATE, partialFirst), 0.96);
    const visible = (samples: ReturnType<typeof read>) => samples.map(sample => sample.occluded ? null : sample.rgb);
    expect(visible(hiddenFirst)).toEqual(visible(staticFirst));
    const second = shade(read(SOLVED_FAST_STATE, partialSecond), 1.01);
    const { blind } = await reconstruct([hiddenFirst, null, second, null, read(SOLVED_FAST_STATE)], "D");
    // A real hidden turn is physically possible, but no visible observation can
    // distinguish it from stationarity. Do not turn the guess into a solve.
    expect(blind).toMatchObject({ failure: "no-observed-turns", moves: [], scramble: "" });
  });

  it.each(["R", "U", "F"])("preserves a visibly contradicted partial start for %s", async turn => {
    const initial = stateFromScramble(turn);
    const { blind } = await reconstruct([
      shade(read(initial, partialFirst), 0.96), null,
      shade(read(SOLVED_FAST_STATE, partialSecond), 1.01), null, read(SOLVED_FAST_STATE),
    ], turn);
    expect(blind.failure).toBeUndefined();
    expect(blind.moves.map(move => move.move)).toEqual([`${turn}'`]);
    expect(applyFastMoves(initial, blind.moves.map(move => move.move).join(" "))).toBe(SOLVED_FAST_STATE);
  });

  it("does not hide actual contradictory evidence in a raw still that may be merged", async () => {
    const middle = stateFromScramble("D");
    const { blind } = await reconstruct([
      shade(read(SOLVED_FAST_STATE, partialFirst), 0.96), null,
      shade(read(middle, partialSecond), 1.01), null, read(SOLVED_FAST_STATE),
    ], "");
    // We know a raw still differs, even when its overlap with the previous
    // partial view agrees. The no-observed-turn guard cannot discard it.
    expect(blind.failure).not.toBe("no-observed-turns");
  });

  it("does not manufacture a solved ending from clearly mixed or wholly unreadable views", async () => {
    const mixed = await reconstruct(states.slice(0, 3).map(state => read(state)));
    expect(mixed.blind).toMatchObject({ failure: "no-solved-end", moves: [], scramble: "" });
    const hidden = await reconstruct([null, null, null]);
    expect(hidden.known.moves).toEqual([]);
    expect(hidden.blind).toMatchObject({ failure: "no-cube", moves: [], scramble: "" });
  });
});
