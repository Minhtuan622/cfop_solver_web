import { describe, expect, it } from "vitest";
import {
  ColorPalette,
  fitCubePose,
  projectPoint,
  type CubePose,
  type Rgb,
  sampleVisibleStickers,
} from ".";
import { SOLVED_FAST_STATE } from "@/lib/fastCube";

const width = 340,
  height = 180,
  focal = height / 2 / Math.tan((26 * Math.PI) / 180);
const canonical = {
  yaw: -0.8,
  pitch: 0.52,
  roll: 0.03,
  u0: 170,
  v0: 92,
  depth: 11,
  focal,
};
const FACES = [
  {
    first: 0,
    origin: [-1.5, 1.5, -1.5],
    a: [3, 0, 0],
    b: [0, 0, 3],
    normal: [0, 1, 0],
  },
  {
    first: 9,
    origin: [1.5, 1.5, 1.5],
    a: [0, 0, -3],
    b: [0, -3, 0],
    normal: [1, 0, 0],
  },
  {
    first: 18,
    origin: [-1.5, 1.5, 1.5],
    a: [3, 0, 0],
    b: [0, -3, 0],
    normal: [0, 0, 1],
  },
];
const colors: Record<string, Rgb> = {
  U: [235, 235, 235],
  R: [200, 30, 40],
  F: [20, 150, 60],
};
const palette = new ColorPalette(
  Object.entries(colors).map(([letter, rgb]) => ({ letter, rgb }))
);

/** An orthogonal view-direction calculation, not the sampler/score under test.
 * Move the camera vector back through inverse pitch and yaw. Its local
 * coordinate along the outward normal must exceed the plane position. */
function cameraPlaneDots(p: CubePose): number[] {
  const cameraY = p.depth * Math.sin(p.pitch),
    zAfterYaw = p.depth * Math.cos(p.pitch);
  const cameraX = -zAfterYaw * Math.sin(p.yaw),
    cameraZ = zAfterYaw * Math.cos(p.yaw);
  return FACES.map(
    f =>
      f.normal[0] * cameraX +
      f.normal[1] * cameraY +
      f.normal[2] * cameraZ -
      1.5
  );
}

/** Draw only physically visible face planes. Near-edge controls use two
 * adjacent faces, with both other opposite planes cullable; no hidden plane
 * is painted atop a front face. Clean flat colors and seams, no teacher input. */
function independentlyRender(pose: CubePose) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < data.length; i += 4) data.set([200, 198, 192, 255], i);
  const dots = cameraPlaneDots(pose);
  for (const [faceIndex, face] of FACES.entries()) {
    if (dots[faceIndex] <= 0) continue;
    for (let i = 0; i < 260; i++)
      for (let j = 0; j < 260; j++) {
        const u = (j + 0.5) / 260,
          v = (i + 0.5) / 260,
          cellU = u * 3,
          cellV = v * 3;
        const gap =
          Math.abs(cellU - Math.round(cellU)) < 0.07 ||
          cellU < 0.07 ||
          cellU > 2.93 ||
          Math.abs(cellV - Math.round(cellV)) < 0.07 ||
          cellV < 0.07 ||
          cellV > 2.93;
        const rgb = gap
          ? [20, 20, 20]
          : colors[
              SOLVED_FAST_STATE[
                face.first + Math.floor(cellV) * 3 + Math.floor(cellU)
              ]
            ];
        const xyz = face.origin.map(
          (o, k) => o + face.a[k] * u + face.b[k] * v
        ) as [number, number, number];
        const p = projectPoint(pose, ...xyz);
        const x = Math.round(p.x),
          y = Math.round(p.y);
        if (x >= 0 && x < width && y >= 0 && y < height)
          data.set([...rgb, 255], (y * width + x) * 4);
      }
  }
  return { width, height, data };
}

describe("camera-facing sticker evidence", () => {
  const frame = independentlyRender(canonical);
  it("keeps all three actual front faces readable for a normal centered cube", () => {
    expect(cameraPlaneDots(canonical).every(dot => dot > 0)).toBe(true);
    for (const previous of [null, canonical]) {
      const result = fitCubePose(frame, { previous, quick: true });
      expect(result).not.toBeNull();
      expect(cameraPlaneDots(result!.pose).every(dot => dot > 0)).toBe(true);
      expect(
        sampleVisibleStickers(frame, result!.pose).every(
          sample =>
            !sample.occluded &&
            palette.classify(sample.rgb).letter ===
              SOLVED_FAST_STATE[sample.facelet]
        )
      ).toBe(true);
    }
  });
  it.each([-3.5, -2.5, -1.9, 0.5, 2.5])(
    "does not report readable stickers on a back-facing plane of an accepted tracked pose from yaw %s",
    yaw => {
      const previous = { ...canonical, yaw };
      expect(cameraPlaneDots(previous).some(dot => dot < 0)).toBe(true);
      const result = fitCubePose(frame, { previous, quick: true });
      if (!result) return; // safe abstention/reacquisition are both acceptable.
      const dots = cameraPlaneDots(result.pose);
      const read = sampleVisibleStickers(frame, result.pose);
      for (let face = 0; face < 3; face++)
        if (dots[face] <= 0)
          expect(
            read.slice(face * 9, face * 9 + 9).every(sample => sample.occluded)
          ).toBe(true);
    }
  );
  it.each([
    { yaw: -1.55, hidden: 2 },
    { yaw: -0.02, hidden: 1 },
  ])(
    "near-edge two-face geometry yaw $yaw keeps hidden plane $hidden occluded",
    ({ yaw, hidden }) => {
      const pose = { ...canonical, yaw };
      const dots = cameraPlaneDots(pose);
      expect(dots[hidden]).toBeLessThan(0);
      expect(dots.filter(dot => dot > 0)).toHaveLength(2);
      const frame = independentlyRender(pose);
      const read = sampleVisibleStickers(frame, pose);
      const visibleSamples = read.filter(
        sample => Math.floor(sample.facelet / 9) !== hidden && !sample.occluded
      );
      expect(visibleSamples.length).toBeGreaterThan(12);
      expect(
        visibleSamples.every(
          sample =>
            palette.classify(sample.rgb).letter ===
            SOLVED_FAST_STATE[sample.facelet]
        )
      ).toBe(true);
      expect(
        read
          .slice(hidden * 9, hidden * 9 + 9)
          .every(
            sample =>
              sample.occluded && sample.rgb.every(channel => channel === 0)
          )
      ).toBe(true);
    }
  );
});
