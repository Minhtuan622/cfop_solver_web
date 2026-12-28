import { describe, expect, it } from "vitest";
import { SOLVED_FAST_STATE, stateFromScramble } from "@/lib/fastCube";
import { ColorPalette } from "./colorPalette";
import { faceletCenter, fitCubePose, isSkin, projectPoint, type CubePose } from "./cubePose";
import { darkMask, type FrameImage } from "./cubeLocator";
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


/** Simple reference for the final fit score. Deliberately rebuild each world
 * point, rotate it independently, and calculate the 3×3 averages directly
 * instead of using the production caches/integral images. */
function referenceFitScore(frame: FrameImage, pose: CubePose): number {
  const dark = darkMask(frame);
  const skin = Uint8Array.from(dark, (_, pixel) =>
    Number(isSkin([frame.data[pixel * 4], frame.data[pixel * 4 + 1], frame.data[pixel * 4 + 2]])));

  function projected(x: number, y: number, z: number): Point {
    const yawX = Math.cos(pose.yaw) * x + Math.sin(pose.yaw) * z;
    const yawZ = -Math.sin(pose.yaw) * x + Math.cos(pose.yaw) * z;
    const pitchY = Math.cos(pose.pitch) * y - Math.sin(pose.pitch) * yawZ;
    const pitchZ = Math.sin(pose.pitch) * y + Math.cos(pose.pitch) * yawZ;
    const imageX = Math.cos(pose.roll) * yawX - Math.sin(pose.roll) * pitchY;
    const imageY = Math.sin(pose.roll) * yawX + Math.cos(pose.roll) * pitchY;
    const scale = pose.focal / Math.max(0.5, pose.depth - pitchZ);
    return { x: pose.u0 + scale * imageX, y: pose.v0 - scale * imageY };
  }

  function sample(mask: Uint8Array, point: Point): number {
    const { width, height } = frame;
    const x = Math.min(width - 1.001, Math.max(0, point.x));
    const y = Math.min(height - 1.001, Math.max(0, point.y));
    const ix = Math.floor(x), iy = Math.floor(y);
    const tx = x - ix, ty = y - iy;
    function mean(cx: number, cy: number): number {
      let sum = 0, count = 0;
      for (let py = Math.max(0, cy - 1); py <= Math.min(height - 1, cy + 1); py++)
        for (let px = Math.max(0, cx - 1); px <= Math.min(width - 1, cx + 1); px++) {
          sum += mask[py * width + px];
          count++;
        }
      // Production blur maps store each local average as Float32.
      return Math.fround(sum / count);
    }
    const top = mean(ix, iy) * (1 - tx) + mean(ix + 1, iy) * tx;
    const bottom = mean(ix, iy + 1) * (1 - tx) + mean(ix + 1, iy + 1) * tx;
    return top * (1 - ty) + bottom * ty;
  }

  function inImage(point: Point): boolean {
    return point.x >= 0 && point.x < frame.width && point.y >= 0 && point.y < frame.height;
  }

  let darkLines = 0, lineWeight = 0, darkCentres = 0, centreWeight = 0;
  for (const { origin, a, b } of FACES) {
    const at = (u: number, v: number) => projected(...origin.map((o, i) => o + a[i] * u + b[i] * v) as [number, number, number]);
    for (let grid = 0; grid <= 3; grid++)
      for (let step = 0; step < 12; step++) {
        const t = (step + 0.5) / 12;
        for (const point of [at(t, grid / 3), at(grid / 3, t)]) {
          if (!inImage(point)) continue;
          const visible = 1 - sample(skin, point);
          darkLines += visible * sample(dark, point);
          lineWeight += visible;
        }
      }
    for (let row = 0; row < 3; row++)
      for (let col = 0; col < 3; col++) {
        const point = at((col + 0.5) / 3, (row + 0.5) / 3);
        if (!inImage(point)) continue;
        const visible = 1 - sample(skin, point);
        darkCentres += visible * sample(dark, point);
        centreWeight += visible;
      }
  }
  return darkLines / lineWeight - 0.8 * (centreWeight ? darkCentres / centreWeight : 0);
}

describe("geometry score reference", () => {
  it.each([
    { yaw: -37, pitch: 31, depth: 8.6, roll: -4, light: [0.76, 0.88, 0.96], state: SOLVED_FAST_STATE, cover: -1 },
    { yaw: -63, pitch: 22, depth: 9.2, roll: 8, light: [0.91, 0.75, 0.86], state: scrambled, cover: -1 },
    { yaw: -49, pitch: 28, depth: 8.8, roll: 6, light: [0.85, 0.93, 0.79], state: scrambled, cover: 0 },
  ])("matches independently sampled contrast for a varied projected frame", ({ yaw, pitch, depth, roll, light, state, cover }) => {
    const pose = { ...poseOf(yaw, pitch, depth, roll), u0: 174, v0: 86 };
    const frame = render(pose, state, light, cover);
    for (const previous of [null, pose]) {
      const fit = fitCubePose(frame, { previous, quick: true });
      expect(fit).not.toBeNull();
      expect(fit!.score).toBeCloseTo(referenceFitScore(frame, fit!.pose), 12);
    }
  });

  it("matches contrast using only visible projected points when a cube crosses the image edge", () => {
    const pose = { ...poseOf(-45, 30, 8.8), u0: 28 };
    const frame = render(pose, scrambled, shade);
    const fit = fitCubePose(frame, { previous: pose, quick: true });
    expect(fit).not.toBeNull();
    expect(Math.abs(fit!.pose.u0 - pose.u0)).toBeLessThan(8);
    expect(sampleVisibleStickers(frame, fit!.pose).some(sample => sample.occluded)).toBe(true);
    expect(fit!.score).toBeCloseTo(referenceFitScore(frame, fit!.pose), 12);
  });

  it("does not assign a geometric score to a blank frame, even with an earlier pose", () => {
    const blank = { width: 320, height: 180, data: new Uint8ClampedArray(320 * 180 * 4).fill(180) };
    expect(fitCubePose(blank)).toBeNull();
    expect(fitCubePose(blank, { previous: poseOf(-45, 30, 9), quick: true })).toBeNull();
  });
});
