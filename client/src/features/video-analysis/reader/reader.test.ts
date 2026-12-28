import { describe, expect, it } from "vitest";
import { SOLVED_FAST_STATE } from "@/lib/fastCube";
import { ColorPalette, rgbToLab } from "./colorPalette";
import { convexHull, locateCube, simplifyPolygon, type FrameImage } from "./cubeLocator";
import { faceletCenter, fitCubePose, isSkin, projectPoint, type CubePose } from "./cubePose";
import { applyHomography, unitSquareToQuad } from "./homography";
import { sampleVisibleStickers, type Rgb } from "./stickerReader";

const COLORS: Record<string, Rgb> = {
  U: [235, 235, 235],
  R: [200, 30, 40],
  F: [20, 150, 60],
  D: [230, 200, 20],
  L: [235, 120, 20],
  B: [20, 70, 190],
};

/** Vẽ khối bằng cách rải dày các điểm của ba mặt nhìn thấy; đủ để thử bộ tìm khối mà không cần trình duyệt. */
function renderCube(pose: CubePose, state: string, width: number, height: number): FrameImage {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let index = 0; index < width * height; index += 1) data.set([200, 198, 192, 255], index * 4);
  const faces = [
    { first: 0, origin: [-1.5, 1.5, -1.5], a: [3, 0, 0], b: [0, 0, 3] },
    { first: 9, origin: [1.5, 1.5, 1.5], a: [0, 0, -3], b: [0, -3, 0] },
    { first: 18, origin: [-1.5, 1.5, 1.5], a: [3, 0, 0], b: [0, -3, 0] },
  ];
  const steps = 260;
  for (const face of faces)
    for (let i = 0; i < steps; i += 1)
      for (let j = 0; j < steps; j += 1) {
        const u = (j + 0.5) / steps;
        const v = (i + 0.5) / steps;
        const cellU = u * 3;
        const cellV = v * 3;
        const inGapU = Math.abs(cellU - Math.round(cellU)) < 0.07 || cellU < 0.07 || cellU > 2.93;
        const inGapV = Math.abs(cellV - Math.round(cellV)) < 0.07 || cellV < 0.07 || cellV > 2.93;
        const color: Rgb = inGapU || inGapV ? [20, 20, 20] : COLORS[state[face.first + Math.floor(cellV) * 3 + Math.floor(cellU)]];
        const point = projectPoint(
          pose,
          face.origin[0] + face.a[0] * u + face.b[0] * v,
          face.origin[1] + face.a[1] * u + face.b[1] * v,
          face.origin[2] + face.a[2] * u + face.b[2] * v
        );
        const x = Math.round(point.x);
        const y = Math.round(point.y);
        if (x >= 0 && y >= 0 && x < width && y < height) data.set([...color, 255], (y * width + x) * 4);
      }
  return { data, width, height };
}

const FOCAL = 180 / 2 / Math.tan((52 * Math.PI) / 360);
const POSE: CubePose = { yaw: -0.8, pitch: 0.52, roll: 0.03, u0: 170, v0: 92, depth: 11, focal: FOCAL };
const rad = (degrees: number) => (degrees * Math.PI) / 180;

describe("homography", () => {
  it("maps the unit square corners and centre onto the quad", () => {
    const quad = [
      { x: 10, y: 10 },
      { x: 110, y: 20 },
      { x: 100, y: 120 },
      { x: 0, y: 100 },
    ] as const;
    const h = unitSquareToQuad(quad)!;
    quad.forEach((corner, index) => {
      const [u, v] = [[0, 0], [1, 0], [1, 1], [0, 1]][index];
      const mapped = applyHomography(h, u, v);
      expect(mapped.x).toBeCloseTo(corner.x, 6);
      expect(mapped.y).toBeCloseTo(corner.y, 6);
    });
  });
  it("returns null for a degenerate quad", () => {
    const p = { x: 5, y: 5 };
    expect(unitSquareToQuad([p, p, p, p])).toBeNull();
  });
});

describe("geometry helpers", () => {
  it("builds a convex hull and simplifies it to six vertices", () => {
    const hull = convexHull([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }, { x: 5, y: 5 }]);
    expect(hull).toHaveLength(4);
    const circle = Array.from({ length: 24 }, (_, i) => ({ x: 50 + 40 * Math.cos((i * Math.PI) / 12), y: 50 + 40 * Math.sin((i * Math.PI) / 12) }));
    expect(simplifyPolygon(convexHull(circle), 6)).toHaveLength(6);
  });
  it("places U, R and F facelet centres on the right faces", () => {
    expect(faceletCenter(4)).toEqual([0, 1.5, 0]);
    expect(faceletCenter(13)).toEqual([1.5, 0, 0]);
    expect(faceletCenter(22)).toEqual([0, 0, 1.5]);
    expect(faceletCenter(0)[2]).toBe(-1);
    expect(faceletCenter(26)).toEqual([1, -1, 1.5]);
  });
  it("shows F on the left and R on the right for a negative yaw", () => {
    const f = projectPoint(POSE, 0, 0, 1.5);
    const r = projectPoint(POSE, 1.5, 0, 0);
    const u = projectPoint(POSE, 0, 1.5, 0);
    expect(f.x).toBeLessThan(r.x);
    expect(u.y).toBeLessThan(f.y);
  });
  it("tells skin from sticker colours", () => {
    expect(isSkin([225, 172, 138])).toBe(true);
    expect(isSkin([92, 58, 36])).toBe(true);
    for (const colour of Object.values(COLORS)) expect(isSkin(colour)).toBe(false);
  });
});

describe("colour palette", () => {
  const palette = new ColorPalette(Object.entries(COLORS).map(([letter, rgb]) => ({ letter, rgb })));
  it("classifies shaded colours to the nearest known letter", () => {
    expect(palette.classify([180, 25, 35]).letter).toBe("R");
    expect(palette.classify([15, 120, 50]).letter).toBe("F");
    expect(palette.classify([205, 205, 205]).letter).toBe("U");
    expect(palette.classify([60, 90, 170]).letter).toBe("B");
  });
  it("reports a margin and the letters it knows", () => {
    expect(palette.letters.sort().join("")).toBe("BDFLRU");
    expect(palette.classify(COLORS.D).margin).toBeGreaterThan(10);
    expect(rgbToLab([255, 255, 255])[0]).toBeCloseTo(100, 0);
  });
});

describe("cube reader on a rendered cube", () => {
  const frame = renderCube(POSE, SOLVED_FAST_STATE, 340, 180);

  it("locates the cube silhouette", () => {
    const hexagon = locateCube(frame);
    expect(hexagon).not.toBeNull();
    expect(Math.abs(hexagon!.top.x - projectPoint(POSE, -1.5, 1.5, -1.5).x)).toBeLessThan(6);
  });

  it("recovers the pose and reads every visible sticker", () => {
    const fit = fitCubePose(frame);
    expect(fit).not.toBeNull();
    expect(Math.abs(fit!.pose.yaw - POSE.yaw)).toBeLessThan(rad(4));
    expect(Math.abs(fit!.pose.pitch - POSE.pitch)).toBeLessThan(rad(4));
    const palette = new ColorPalette(Object.entries(COLORS).map(([letter, rgb]) => ({ letter, rgb })));
    const samples = sampleVisibleStickers(frame, fit!.pose);
    expect(samples).toHaveLength(27);
    const wrong = samples.filter(sample => palette.classify(sample.rgb).letter !== SOLVED_FAST_STATE[sample.facelet]);
    expect(wrong).toHaveLength(0);
    expect(samples.every(sample => !sample.occluded)).toBe(true);
  });

  it("rejects a uniformly dark region after tracking a cube", () => {
    const dark = { width: 340, height: 180, data: new Uint8ClampedArray(340 * 180 * 4) };
    for (let i = 0; i < dark.data.length; i += 4) dark.data.set([200, 200, 200, 255], i);
    for (let y = 40; y < 140; y += 1)
      for (let x = 110; x < 230; x += 1)
        dark.data.set([20, 20, 20, 255], (y * dark.width + x) * 4);
    expect(fitCubePose(dark)).toBeNull();
    expect(fitCubePose(dark, { previous: POSE, quick: true })).toBeNull();
  });

  it.each([[-0.8, 0.52, 1], [-0.65, 0.45, 0.85], [-0.95, 0.65, 0.95]])(
    "preserves valid sticker reads at yaw %s pitch %s shade %s",
    (yaw, pitch, shade) => {
      const pose = { ...POSE, yaw, pitch };
      const rendered = renderCube(pose, SOLVED_FAST_STATE, 340, 180);
      for (let i = 0; i < rendered.data.length; i += 4)
        for (let c = 0; c < 3; c += 1) rendered.data[i + c] *= shade;
      const palette = new ColorPalette(Object.entries(COLORS).map(([letter, rgb]) => ({ letter, rgb })));
      for (const previous of [null, pose]) {
        const fit = fitCubePose(rendered, { previous, quick: true });
        expect(fit).not.toBeNull();
        const samples = sampleVisibleStickers(rendered, fit!.pose);
        expect(samples).toHaveLength(27);
        expect(samples.every(sample => !sample.occluded && palette.classify(sample.rgb).letter === SOLVED_FAST_STATE[sample.facelet])).toBe(true);
      }
    }
  );

  it.each(["left", "right", "above", "below"] as const)(
    "does not give an entirely off-screen pose contrast from the %s border",
    side => {
      const width = 320, height = 180;
      const data = new Uint8ClampedArray(width * height * 4);
      for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
          // A striped edge has no cube. Clamping every off-screen projected
          // point to this strip used to fabricate dark-grid/bright-centre evidence.
          const edge = side === "left" ? x < 4 : side === "right" ? x >= width - 4
            : side === "above" ? y < 4 : y >= height - 4;
          const along = side === "left" || side === "right" ? y : x;
          const shade = edge && along % 15 < 5.25 ? 10 : 200;
          data.set([shade, shade, shade, 255], (y * width + x) * 4);
        }
      const previous = { ...POSE,
        u0: side === "left" ? -300 : side === "right" ? width + 300 : width / 2,
        v0: side === "above" ? -300 : side === "below" ? height + 300 : height / 2,
      };
      expect(fitCubePose({ width, height, data }, { previous, quick: true })).toBeNull();
    }
  );

  it("still tracks a partially clipped actual cube using its visible evidence", () => {
    const pose = { ...POSE, u0: 28 };
    const clipped = renderCube(pose, SOLVED_FAST_STATE, 340, 180);
    const fit = fitCubePose(clipped, { previous: pose, quick: true });
    expect(fit).not.toBeNull();
    expect(Math.abs(fit!.pose.u0 - pose.u0)).toBeLessThan(8);
    const reads = sampleVisibleStickers(clipped, fit!.pose);
    expect(reads.some(sample => sample.occluded)).toBe(true);
    expect(reads.some(sample => !sample.occluded)).toBe(true);
  });

  it("finds no cube in an empty frame", () => {
    const empty: FrameImage = { width: 120, height: 80, data: new Uint8ClampedArray(120 * 80 * 4).fill(200) };
    expect(fitCubePose(empty)).toBeNull();
    expect(fitCubePose(empty, { previous: POSE, quick: true })).toBeNull();
  });
});
