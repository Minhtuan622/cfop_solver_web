import { describe, expect, it } from "vitest";
import { findLabelProblems } from "./reconstruction";
import { createRandom, createSyntheticLabel, planTimeline, randomMoveScramble, randomRenderSettings } from "./syntheticPlan";

const AXIS: Record<string, number> = { U: 0, D: 0, R: 1, L: 1, F: 2, B: 2 };

const INPUT = {
  id: "synthetic-0001",
  seed: 1,
  scramble: "R U F",
  inspection: "",
  phases: [
    { name: "cross", moves: ["F'"] },
    { name: "f2l", moves: ["U'", "R'"] },
  ],
  video: { width: 640, height: 360, fps: 30 },
  speed: "normal" as const,
};

describe("createRandom", () => {
  it("repeats the same sequence for the same seed", () => {
    const left = createRandom(42);
    const right = createRandom(42);
    const values = Array.from({ length: 5 }, () => left());
    expect(values).toEqual(Array.from({ length: 5 }, () => right()));
    expect(values.every(value => value >= 0 && value < 1)).toBe(true);
    expect(createRandom(43)()).not.toBe(values[0]);
  });
});

describe("randomMoveScramble", () => {
  it("never repeats a face and never stacks three turns on one axis", () => {
    for (let seed = 0; seed < 50; seed += 1) {
      const faces = randomMoveScramble(createRandom(seed)).split(" ").map(move => move[0]);
      expect(faces).toHaveLength(21);
      faces.forEach((face, index) => {
        if (index > 0) expect(face).not.toBe(faces[index - 1]);
        if (index > 1) expect(AXIS[face] === AXIS[faces[index - 1]] && AXIS[face] === AXIS[faces[index - 2]]).toBe(false);
      });
    }
  });
});

describe("planTimeline", () => {
  it("times moves in order with holds before and after, and phases covering every move", () => {
    const timeline = planTimeline(createRandom(3), [{ name: "a", moves: ["R U2"] }, { name: "empty", moves: [] }, { name: "b", moves: ["y", "F'"] }], {
      speed: "slow",
      holdBeforeMs: 1000,
      holdAfterMs: 500,
    });
    expect(timeline.moves.map(move => move.move)).toEqual(["R", "U2", "y", "F'"]);
    expect(timeline.moves[0].startMs).toBe(1000);
    timeline.moves.forEach((move, index) => {
      expect(move.endMs).toBeGreaterThan(move.startMs);
      if (index > 0) expect(move.startMs).toBeGreaterThanOrEqual(timeline.moves[index - 1].endMs);
    });
    expect(timeline.phases).toEqual([
      { name: "a", from: 0, to: 2 },
      { name: "b", from: 2, to: 4 },
    ]);
    expect(timeline.durationMs).toBe(timeline.moves.at(-1)!.endMs + 500);
  });

  it("rejects notation the renderer cannot animate", () => {
    expect(() => planTimeline(createRandom(1), [{ name: "a", moves: ["Q"] }], { speed: "normal" })).toThrow(/Unsupported move/);
  });
});

describe("createSyntheticLabel", () => {
  it("builds a valid, reproducible label with render settings in range", () => {
    const label = createSyntheticLabel(INPUT);
    expect(findLabelProblems(label)).toEqual([]);
    expect(label.video).toMatchObject({ file: "synthetic-0001.webm", width: 640, height: 360, fps: 30 });
    expect(createSyntheticLabel(INPUT)).toEqual(label);
    expect(label.render.camera.fill).toBeGreaterThanOrEqual(0.3);
    expect(label.render.camera.fill).toBeLessThanOrEqual(0.6);
    expect(Object.values(label.render.stickerColors).every(color => /^#[0-9a-f]{6}$/.test(color))).toBe(true);
  });

  it("refuses a solution that does not solve the scramble", () => {
    expect(() => createSyntheticLabel({ ...INPUT, phases: [{ name: "cross", moves: ["F'"] }] })).toThrow(/Invalid synthetic label/);
  });

  it("varies the scene between seeds", () => {
    const first = randomRenderSettings(createRandom(1), INPUT.video);
    const second = randomRenderSettings(createRandom(2), INPUT.video);
    expect(first).not.toEqual(second);
  });
});
