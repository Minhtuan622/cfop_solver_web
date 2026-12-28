import { describe, expect, it } from "vitest";
import {
  ColorPalette,
  fitCubePose,
  projectPoint,
  type CubePose,
  type Rgb,
  sampleVisibleStickers,
} from ".";
import { hasCameraFacingFaceInFrame } from "./cubePose";
import { SOLVED_FAST_STATE, stateFromScramble } from "@/lib/fastCube";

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
  D: [230, 200, 20],
  L: [235, 120, 20],
  B: [20, 70, 190],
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
function independentlyRender(
  pose: CubePose,
  state = SOLVED_FAST_STATE,
  background: Rgb = [200, 198, 192],
  seams: Rgb = [20, 20, 20],
  size = { width, height }
) {
  const { width, height } = size;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < data.length; i += 4) data.set([...background, 255], i);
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
          ? seams
          : colors[
              state[face.first + Math.floor(cellV) * 3 + Math.floor(cellU)]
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

describe("reacquiring a stale non-visible pose", () => {
  it.each([
    {
      pose: canonical,
      state: SOLVED_FAST_STATE,
      background: [200, 198, 192] as Rgb,
      seams: [20, 20, 20] as Rgb,
    },
    {
      pose: {
        ...canonical,
        u0: 119,
        v0: 80,
        yaw: -0.61,
        pitch: 0.43,
        roll: -0.07,
        depth: 9.5,
      },
      state: stateFromScramble("R U F2 L D"),
      background: [155, 160, 175] as Rgb,
      seams: [35, 35, 35] as Rgb,
    },
    {
      pose: {
        ...canonical,
        u0: 219,
        v0: 96,
        yaw: -1.49,
        pitch: 0.58,
        depth: 10,
      },
      state: stateFromScramble("R U F2 L D"),
      background: [230, 225, 215] as Rgb,
      seams: [45, 45, 45] as Rgb,
    },
  ])(
    "never accepts an entirely hidden tracked pose for $pose",
    ({ pose, state, background, seams }) => {
      const frame = independentlyRender(pose, state, background, seams);
      const previous = {
        ...pose,
        yaw: pose.yaw + Math.PI,
        pitch: -pose.pitch,
        roll: pose.roll + Math.PI,
      };
      expect(cameraPlaneDots(previous).every(dot => dot <= 0)).toBe(true);
      const fit = fitCubePose(frame, { previous, quick: true });
      expect(fit).not.toBeNull();
      expect(cameraPlaneDots(fit!.pose).some(dot => dot > 0)).toBe(true);
      // Reacquisition must agree with the unconstrained locator, not merely
      // return a different pose around the stale, unsupported orientation.
      expect(fit).toEqual(fitCubePose(frame));
      expect(
        Math.hypot(fit!.pose.u0 - pose.u0, fit!.pose.v0 - pose.v0)
      ).toBeLessThan(12);
    }
  );
  it.each([
    { pose: { ...canonical, yaw: 0, pitch: 0, roll: 0 }, visible: 1 },
    { pose: { ...canonical, yaw: -1.55 }, visible: 2 },
    { pose: canonical, visible: 3 },
  ])(
    "preserves tracked poses with $visible visible faces",
    ({ pose, visible }) => {
      const frame = independentlyRender(pose);
      expect(cameraPlaneDots(pose).filter(dot => dot > 0)).toHaveLength(
        visible
      );
      const fit = fitCubePose(frame, { previous: pose, quick: true });
      expect(fit).not.toBeNull();
      expect(cameraPlaneDots(fit!.pose).filter(dot => dot > 0)).toHaveLength(
        visible
      );
      expect(
        Math.hypot(fit!.pose.u0 - pose.u0, fit!.pose.v0 - pose.v0)
      ).toBeLessThan(3);
      const samples = sampleVisibleStickers(frame, fit!.pose).filter(
        sample => !sample.occluded
      );
      expect(samples).toHaveLength(visible * 9);
      expect(
        samples.every(
          sample =>
            palette.classify(sample.rgb).letter ===
            SOLVED_FAST_STATE[sample.facelet]
        )
      ).toBe(true);
    }
  );
  it("does not reacquire a blank frame from a hidden tracked pose", () => {
    const data = new Uint8ClampedArray(width * height * 4).fill(200);
    const previous = {
      ...canonical,
      yaw: canonical.yaw + Math.PI,
      pitch: -canonical.pitch,
      roll: canonical.roll + Math.PI,
    };
    expect(
      fitCubePose({ width, height, data }, { previous, quick: true })
    ).toBeNull();
  });
});

describe("reacquiring a tracked pose with no modeled face in frame", () => {
  const size = { width: 220, height: 140 };
  const focal = size.height / 2 / Math.tan((26 * Math.PI) / 180);
  const edgePose = {
    ...canonical,
    yaw: -2.2,
    pitch: -0.5,
    roll: 0.05,
    u0: -12,
    v0: 70,
    depth: 10,
    focal,
  };
  const rightPose = { ...edgePose, yaw: 0.5, u0: 232 };
  const bg: Rgb = [205, 208, 210];
  /** Texture only on the edge, not generated from a cube projection. */
  function withBorder(
    frame: ReturnType<typeof independentlyRender>,
    pattern: number
  ) {
    for (let y = 0; y < size.height; y++)
      for (let x = 0; x < size.width; x++) {
        const dark =
          (x < 20 || x > size.width - 20) &&
          (pattern === 0
            ? y % 14 < 4
            : pattern === 1
              ? x % 10 < 3 || y % 18 < 3
              : (x + y) % 16 < 4);
        if (dark) frame.data.set([10, 10, 10, 255], (y * size.width + x) * 4);
      }
    return frame;
  }
  function blankFrame() {
    const data = new Uint8ClampedArray(size.width * size.height * 4);
    for (let i = 0; i < data.length; i += 4) data.set([...bg, 255], i);
    return { ...size, data };
  }

  it.each([
    { pattern: 0, previous: edgePose },
    { pattern: 1, previous: rightPose },
    { pattern: 2, previous: rightPose },
  ])(
    "rejects stale tracking of an empty scene with border pattern $pattern",
    ({ pattern, previous }) => {
      const frame = withBorder(blankFrame(), pattern);
      expect(fitCubePose(frame)).toBeNull();
      const tracked = fitCubePose(frame, { previous, quick: true });
      expect(tracked).toBeNull();
    }
  );
  it.each([
    {
      pattern: 0,
      state: SOLVED_FAST_STATE,
      pose: { ...canonical, u0: 108, v0: 67, depth: 9.8, focal },
    },
    {
      pattern: 2,
      state: stateFromScramble("R U F2 L D"),
      pose: {
        ...canonical,
        u0: 130,
        v0: 75,
        yaw: -0.62,
        pitch: 0.47,
        roll: -0.06,
        depth: 9.2,
        focal,
      },
    },
  ])(
    "reacquires a moved cube instead of its old border pose, pattern $pattern",
    ({ pattern, state, pose }) => {
      const frame = withBorder(
        independentlyRender(pose, state, bg, [35, 35, 35], size),
        pattern
      );
      const fresh = fitCubePose(frame);
      expect(fresh).not.toBeNull();
      expect(
        Math.hypot(fresh!.pose.u0 - pose.u0, fresh!.pose.v0 - pose.v0)
      ).toBeLessThan(7);
      const tracked = fitCubePose(frame, { previous: edgePose, quick: true });
      expect(tracked).toEqual(fresh);
    }
  );
  it.each([
    {
      name: "clipped three-face",
      pose: { ...canonical, u0: 12, v0: 65, depth: 9.8, focal },
      state: SOLVED_FAST_STATE,
      occluded: false,
    },
    {
      name: "clipped two-face",
      pose: { ...canonical, yaw: -1.55, u0: 12, v0: 75, depth: 9.2, focal },
      state: stateFromScramble("R U F2 L D"),
      occluded: false,
    },
    {
      name: "partly hand-occluded cube",
      pose: { ...canonical, u0: 121, v0: 65, depth: 9.8, focal },
      state: stateFromScramble("L2 D U F R"),
      occluded: true,
    },
  ])(
    "retains a legitimate $name despite imperfect evidence",
    ({ pose, state, occluded }) => {
      const frame = independentlyRender(pose, state, bg, [35, 35, 35], size);
      if (occluded) {
        for (let y = 59; y < 81; y++)
          for (let x = 118; x < 138; x++)
            frame.data.set([220, 165, 128, 255], (y * size.width + x) * 4);
      }
      const previous = { ...pose, u0: pose.u0 + 1, v0: pose.v0 - 1 };
      const fit = fitCubePose(frame, { previous, quick: true });
      expect(fit).not.toBeNull();
      expect(
        Math.hypot(fit!.pose.u0 - pose.u0, fit!.pose.v0 - pose.v0)
      ).toBeLessThan(8);
      const samples = sampleVisibleStickers(frame, fit!.pose);
      expect(samples.some(s => s.occluded)).toBe(true);
      expect(samples.some(s => !s.occluded)).toBe(true);
    }
  );
});

describe("conservative bounds of a camera-facing plane", () => {
  const face = {
    ...canonical,
    yaw: 0,
    pitch: 0,
    roll: 0,
    depth: 11.5,
    focal: 100,
    u0: 50,
    v0: 50,
  };
  it.each([
    { u0: -15.51, v0: 50, expected: false },
    { u0: -15.5, v0: 50, expected: true },
    { u0: -15.49, v0: 50, expected: true },
    { u0: 114.49, v0: 50, expected: true },
    { u0: 114.5, v0: 50, expected: false },
    { u0: 50, v0: -15.51, expected: false },
    { u0: 50, v0: -15.5, expected: true },
    { u0: 50, v0: 114.49, expected: true },
    { u0: 50, v0: 114.5, expected: false },
  ])("uses the rounded pixel domain at ($u0,$v0)", ({ u0, v0, expected }) => {
    expect(hasCameraFacingFaceInFrame({ ...face, u0, v0 }, 100, 100)).toBe(
      expected
    );
  });
  it("retains prior facing acceptance near the projection depth clamp", () => {
    expect(
      hasCameraFacingFaceInFrame({ ...face, depth: 2, u0: -100 }, 100, 100)
    ).toBe(true);
  });
});
