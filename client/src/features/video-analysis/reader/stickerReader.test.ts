import { describe, expect, it } from "vitest";
import { SOLVED_FAST_STATE, stateFromScramble } from "@/lib/fastCube";
import { ColorPalette } from "./colorPalette";
import { faceletCenter, fitCubePose, projectPoint, type CubePose } from "./cubePose";
import type { FrameImage } from "./cubeLocator";
import type { Point } from "./homography";
import { sampleVisibleStickers, type Rgb } from "./stickerReader";
import { clusterColors, uniformFaceClusters } from "../engine/colorClusters";

const colors: Record<string, Rgb> = {
  U: [235, 235, 235], R: [190, 30, 40], F: [30, 160, 70],
  D: [235, 215, 40], L: [240, 120, 30], B: [30, 70, 190],
};
const palette = new ColorPalette(Object.entries(colors).map(([letter, rgb]) => ({ letter, rgb })));
const rad = (degrees: number) => degrees * Math.PI / 180;
const FACES = [
  { origin: [-1.5, 1.5, -1.5], a: [3, 0, 0], b: [0, 0, 3] },
  { origin: [1.5, 1.5, 1.5], a: [0, 0, -3], b: [0, -3, 0] },
  { origin: [-1.5, 1.5, 1.5], a: [3, 0, 0], b: [0, -3, 0] },
];

/** Render independently labelled flat polygons, including dark seams,
 * face-dependent illumination and optional skin occlusion. No browser,
 * learned color model, video fixture or reader-controlled sampling. */
function render(pose: CubePose, state: string, shade: readonly number[], coveredFace = -1): FrameImage {
  const width = 320, height = 180;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < data.length; i += 4) data.set([169, 177, 185, 255], i);

  function fill(points: Point[], rgb: Rgb) {
    const x0 = Math.max(0, Math.ceil(Math.min(...points.map(p => p.x))));
    const x1 = Math.min(width - 1, Math.floor(Math.max(...points.map(p => p.x))));
    const y0 = Math.max(0, Math.ceil(Math.min(...points.map(p => p.y))));
    const y1 = Math.min(height - 1, Math.floor(Math.max(...points.map(p => p.y))));
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const edges = points.map((a, i) => {
          const b = points[(i + 1) % 4];
          return (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x);
        });
        if (edges.every(edge => edge >= 0) || edges.every(edge => edge <= 0))
          data.set([...rgb, 255], (y * width + x) * 4);
      }
  }

  FACES.forEach(({ origin, a, b }, face) => {
    function quad(u0: number, v0: number, u1: number, v1: number) {
      return [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([u, v]) =>
        projectPoint(pose, ...origin.map((o, i) => o + u * a[i] + v * b[i]) as [number, number, number]));
    }
    fill(quad(0, 0, 1, 1), face === coveredFace ? [225, 172, 138] : [18, 18, 18]);
    if (face === coveredFace) return;
    for (let j = 0; j < 9; j++) {
      const u = j % 3, v = Math.floor(j / 3);
      const rgb = colors[state[face * 9 + j]].map(c => Math.round(c * shade[face])) as Rgb;
      fill(quad((u + 0.10) / 3, (v + 0.10) / 3, (u + 0.90) / 3, (v + 0.90) / 3), rgb);
    }
  });
  return { width, height, data };
}

const poseOf = (yaw: number, pitch: number, depth: number, roll = 7): CubePose => ({
  yaw: rad(yaw), pitch: rad(pitch), roll: rad(roll), u0: 160, v0: 90, depth,
  focal: 90 / Math.tan(rad(26)),
});
const scrambled = stateFromScramble("R U F L D B");
const shade = [0.7, 0.95, 0.85];

describe("projected local sticker sampling", () => {
  it.each([[-45, 30, 8], [-25, 15, 8], [-65, 15, 8], [-30, 20, 10], [-60, 20, 10], [-72, 25, 9], [-18, 25, 9], [-45, 12, 9], [-40, 50, 7]])(
    "keeps exact-pose samples inside their own sticker (yaw %s pitch %s depth %s)",
    (yaw, pitch, depth) => {
      // Use the known pose to isolate sampling from imperfect pose estimation.
      const pose = poseOf(yaw, pitch, depth);
      for (const state of [SOLVED_FAST_STATE, scrambled]) {
        const samples = sampleVisibleStickers(render(pose, state, shade), pose);
        expect(samples).toHaveLength(27);
        expect(samples.map(sample => sample.point)).toEqual(samples.map(sample =>
          projectPoint(pose, ...faceletCenter(sample.facelet))));
        expect(samples.every(sample => !sample.occluded)).toBe(true);
        expect(samples.map(sample => palette.classify(sample.rgb).letter).join("")).toBe(state.slice(0, 27));
      }
    }
  );

  it("passes actual tracked solved reads through blind clustering while rejecting mixed/covered observations", () => {
    const pose = poseOf(-25, 15, 8);
    const solvedFrame = render(pose, SOLVED_FAST_STATE, shade);
    const fit = fitCubePose(solvedFrame, { previous: pose, quick: true });
    expect(fit).not.toBeNull();
    const solved = sampleVisibleStickers(solvedFrame, fit!.pose);
    const mixed = sampleVisibleStickers(render(pose, scrambled, shade), pose);
    const covered = sampleVisibleStickers(render(pose, SOLVED_FAST_STATE, shade, 0), pose);
    expect(covered.slice(0, 9).every(sample => sample.occluded)).toBe(true);
    const clusters = clusterColors([...solved, ...mixed].filter(sample => !sample.occluded).map(sample => sample.rgb));
    const look = (samples: typeof solved) => samples.map(sample => sample.occluded ? null : clusters.assign(sample.rgb).cluster);
    expect(uniformFaceClusters(look(solved))).not.toBeNull();
    expect(uniformFaceClusters(look(mixed))).toBeNull();
    expect(uniformFaceClusters(look(covered))).toBeNull();

    const outside = sampleVisibleStickers(solvedFrame, { ...pose, u0: -400 });
    expect(outside.every(sample => sample.occluded)).toBe(true);
  });
});
