import { darkMask, locateCube, type FrameImage } from "./cubeLocator";
import type { Point } from "./homography";
import type { Rgb } from "./stickerReader";

/**
 * Tư thế của khối trong ảnh: mô hình camera lỗ kim với tiêu cự cố định theo chiều cao khung hình; khối cạnh 3 đơn vị, tâm ở gốc.
 * `yaw` xoay quanh trục đứng (âm: mặt F sang trái, R sang phải), `pitch` nghiêng để thấy mặt U, `roll` nghiêng ảnh.
 * (`u0`, `v0`) là toạ độ ảnh của tâm khối và `depth` là khoảng cách từ camera tới tâm theo đơn vị cạnh ô.
 */
export type CubePose = { yaw: number; pitch: number; roll: number; u0: number; v0: number; depth: number; focal: number };

export const DEFAULT_VERTICAL_FOV_DEG = 52;

const rad = (degrees: number) => (degrees * Math.PI) / 180;

/** Chiếu một điểm của khối (x: phải, y: lên, z: ra trước) lên ảnh. */
export function projectPoint(pose: CubePose, x: number, y: number, z: number): Point {
  return projectWithRotation(pose, x, y, z,
    Math.cos(pose.yaw), Math.sin(pose.yaw), Math.cos(pose.pitch), Math.sin(pose.pitch),
    Math.cos(pose.roll), Math.sin(pose.roll));
}

function projectWithRotation(
  pose: CubePose, x: number, y: number, z: number,
  cy: number, sy: number, cp: number, sp: number, cr: number, sr: number
): Point {
  const x1 = cy * x + sy * z;
  const z1 = -sy * x + cy * z;
  const y2 = cp * y - sp * z1;
  const z2 = sp * y + cp * z1;
  const x3 = cr * x1 - sr * y2;
  const y3 = sr * x1 + cr * y2;
  const scale = pose.focal / Math.max(0.5, pose.depth - z2);
  return { x: pose.u0 + scale * x3, y: pose.v0 - scale * y3 };
}

/** A face plane is visible only when its outward normal faces the camera.
 * Under projectPoint's pinhole convention the camera is at (0, 0, depth)
 * in rotated coordinates; the cube's face planes are 1.5 units from its
 * centre. Roll and the image offset do not change the facing direction. */
export function cameraFacingFaces(pose: CubePose): readonly [boolean, boolean, boolean] {
  const cameraY = pose.depth * Math.sin(pose.pitch);
  const cameraZAfterYaw = pose.depth * Math.cos(pose.pitch);
  return [
    cameraY > 1.5, // U outward normal
    -Math.sin(pose.yaw) * cameraZAfterYaw > 1.5, // R
    Math.cos(pose.yaw) * cameraZAfterYaw > 1.5, // F
  ];
}

/** Toạ độ 3D của tâm facelet thuộc ba mặt nhìn thấy U (0–8), R (9–17), F (18–26). */
export function faceletCenter(facelet: number): [number, number, number] {
  const face = Math.floor(facelet / 9);
  const row = Math.floor((facelet % 9) / 3);
  const col = facelet % 3;
  if (face === 0) return [col - 1, 1.5, row - 1];
  if (face === 1) return [1.5, 1 - row, 1 - col];
  return [col - 1, 1 - row, 1.5];
}

function rgbToHsv([r, g, b]: Rgb): [number, number, number] {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  let hue = 0;
  if (delta) {
    if (max === r) hue = ((g - b) / delta) % 6;
    else if (max === g) hue = (b - r) / delta + 2;
    else hue = (r - g) / delta + 4;
    hue *= 60;
    if (hue < 0) hue += 360;
  }
  return [hue, max ? delta / max : 0, max / 255];
}

/** Màu da (tay che khối): cam nhạt, độ bão hoà vừa phải; sticker cam thật có độ bão hoà gần tối đa nên không lẫn. */
export function isSkin(rgb: Rgb): boolean {
  const [hue, saturation, value] = rgbToHsv(rgb);
  return hue >= 5 && hue <= 45 && saturation >= 0.18 && saturation <= 0.72 && value >= 0.25;
}

class FloatMap {
  readonly values: Float32Array;
  constructor(
    readonly width: number,
    readonly height: number
  ) {
    this.values = new Float32Array(width * height);
  }
  at(x: number, y: number): number {
    const fx = Math.min(this.width - 1.001, Math.max(0, x));
    const fy = Math.min(this.height - 1.001, Math.max(0, y));
    const x0 = Math.floor(fx);
    const y0 = Math.floor(fy);
    const tx = fx - x0;
    const ty = fy - y0;
    const i = y0 * this.width + x0;
    const v = this.values;
    return (v[i] * (1 - tx) + v[i + 1] * tx) * (1 - ty) + (v[i + this.width] * (1 - tx) + v[i + this.width + 1] * tx) * ty;
  }
}

/** Làm mờ hộp bằng ảnh tích phân. */
function boxBlur(source: Float32Array, width: number, height: number, radius: number): FloatMap {
  const stride = width + 1;
  const integral = new Float64Array(stride * (height + 1));
  for (let y = 0; y < height; y += 1) {
    let row = 0;
    for (let x = 0; x < width; x += 1) {
      row += source[y * width + x];
      integral[(y + 1) * stride + x + 1] = integral[y * stride + x + 1] + row;
    }
  }
  const map = new FloatMap(width, height);
  for (let y = 0; y < height; y += 1) {
    const y0 = Math.max(0, y - radius);
    const y1 = Math.min(height, y + radius + 1);
    for (let x = 0; x < width; x += 1) {
      const x0 = Math.max(0, x - radius);
      const x1 = Math.min(width, x + radius + 1);
      const sum = integral[y1 * stride + x1] - integral[y0 * stride + x1] - integral[y1 * stride + x0] + integral[y0 * stride + x0];
      map.values[y * width + x] = sum / ((x1 - x0) * (y1 - y0));
    }
  }
  return map;
}

type Evidence = { dark: FloatMap; skin: FloatMap };

const LINE_SAMPLES = 12;
const FACE_FRAMES: readonly { origin: [number, number, number]; a: [number, number, number]; b: [number, number, number] }[] = [
  { origin: [-1.5, 1.5, -1.5], a: [3, 0, 0], b: [0, 0, 3] },
  { origin: [1.5, 1.5, 1.5], a: [0, 0, -3], b: [0, -3, 0] },
  { origin: [-1.5, 1.5, 1.5], a: [3, 0, 0], b: [0, -3, 0] },
];

/** Conservative screen bounds of the modeled camera-facing planes.
 * Pixel samples use Math.round, so [-0.5, size - 0.5) can map to pixels.
 * Bounding-box overlap is only a possibility of evidence, not proof that
 * the plane or a sticker is actually visible. */
export function hasCameraFacingFaceInFrame(pose: CubePose, width: number, height: number): boolean {
  const facing = cameraFacingFaces(pose);
  if (!facing.some(Boolean)) return false;
  // A corner box is conservative for the ordinary unclamped perspective
  // projection. Near the depth clamp, leave the prior acceptance rule intact.
  if (pose.depth <= 1.5 * Math.sqrt(3) + 0.5) return true;
  return FACE_FRAMES.some((face, index) => {
    if (!facing[index]) return false;
    const corners = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]) =>
      projectPoint(pose,
        face.origin[0] + face.a[0] * u + face.b[0] * v,
        face.origin[1] + face.a[1] * u + face.b[1] * v,
        face.origin[2] + face.a[2] * u + face.b[2] * v));
    return Math.max(...corners.map(point => point.x)) >= -0.5
      && Math.min(...corners.map(point => point.x)) < width - 0.5
      && Math.max(...corners.map(point => point.y)) >= -0.5
      && Math.min(...corners.map(point => point.y)) < height - 0.5;
  });
}

/** The same world-space grid and center samples for every candidate pose.
 * Build once, preserving the original traversal and floating-point operations. */
const GRID_POINTS: [number, number, number][] = [];
for (const frame of FACE_FRAMES)
  for (let k = 0; k <= 3; k += 1)
    for (let s = 0; s < LINE_SAMPLES; s += 1) {
      const t = (s + 0.5) / LINE_SAMPLES;
      for (const [u, v] of [[t, k / 3], [k / 3, t]]) {
        GRID_POINTS.push([
          frame.origin[0] + frame.a[0] * u + frame.b[0] * v,
          frame.origin[1] + frame.a[1] * u + frame.b[1] * v,
          frame.origin[2] + frame.a[2] * u + frame.b[2] * v,
        ]);
      }
    }
const CENTRE_POINTS = Array.from({ length: 27 }, (_, facelet) => faceletCenter(facelet));

/** Độ khớp của tư thế: các đường kẻ lưới phải tối, tâm sticker phải sáng; điểm rơi vào vùng da bị bỏ qua vì tay che. */
function poseScore(evidence: Evidence, pose: CubePose, requireContrast = false): number {
  let lines = 0;
  let lineWeight = 0;
  let centres = 0;
  let centreWeight = 0;
  const cy = Math.cos(pose.yaw), sy = Math.sin(pose.yaw);
  const cp = Math.cos(pose.pitch), sp = Math.sin(pose.pitch);
  const cr = Math.cos(pose.roll), sr = Math.sin(pose.roll);
  // Bilinear sampling clamps at the image edge, but a projection outside
  // the image is not evidence. Ignore those grid and centre samples so an
  // earlier pose cannot acquire contrast from a striped background border.
  const width = evidence.dark.width, height = evidence.dark.height;
  for (const [x, y, z] of GRID_POINTS) {
    const point = projectWithRotation(pose, x, y, z, cy, sy, cp, sp, cr, sr);
    if (!(point.x >= 0 && point.x < width && point.y >= 0 && point.y < height)) continue;
    const visible = 1 - evidence.skin.at(point.x, point.y);
    lines += visible * evidence.dark.at(point.x, point.y);
    lineWeight += visible;
  }
  for (const [x, y, z] of CENTRE_POINTS) {
    const point = projectWithRotation(pose, x, y, z, cy, sy, cp, sp, cr, sr);
    if (!(point.x >= 0 && point.x < width && point.y >= 0 && point.y < height)) continue;
    const visible = 1 - evidence.skin.at(point.x, point.y);
    centres += visible * evidence.dark.at(point.x, point.y);
    centreWeight += visible;
  }
  // A featureless dark surface gets 0.2 from the existing centre penalty,
  // even though it has no sticker grid. Require visible contrast only
  // for the final candidate; keep the optimizer's score unchanged.
  if (lineWeight < 20 || (requireContrast && (!centreWeight || lines / lineWeight <= centres / centreWeight))) return -Infinity;
  return lines / lineWeight - 0.8 * (centreWeight ? centres / centreWeight : 0);
}

function skinSource(frame: FrameImage): Float32Array {
  const output = new Float32Array(frame.width * frame.height);
  for (let index = 0; index < output.length; index += 1) {
    const offset = index * 4;
    output[index] = isSkin([frame.data[offset], frame.data[offset + 1], frame.data[offset + 2]]) ? 1 : 0;
  }
  return output;
}

type Params = [number, number, number, number, number, number];
const toPose = (params: Params, focal: number): CubePose => ({ yaw: params[0], pitch: params[1], roll: params[2], u0: params[3], v0: params[4], depth: params[5], focal });

export type FitOptions = {
  fovDeg?: number;
  /** Tư thế ở khung trước: thử bám theo trước khi tìm lại từ đầu. */
  previous?: CubePose | null;
  /** Chỉ chạy hai tầng mịn nhất khi bám theo (khối gần như không dịch chuyển giữa hai khung). */
  quick?: boolean;
};

/**
 * Tìm tư thế khối: khởi tạo từ vị trí/kích thước của vùng tối lớn nhất, thử nhiều góc nhìn ban đầu rồi leo đồi nhiều tầng
 * (bản đồ mờ dần). Nếu có `previous` thì thử bám theo tư thế trước trước, không đạt mới tìm lại từ đầu. Trả null nếu không thấy khối hoặc độ khớp quá thấp.
 */
export function fitCubePose(frame: FrameImage, options: FitOptions = {}): { pose: CubePose; score: number } | null {
  const tracked = options.previous ? runFit(frame, options, null, options.previous) : null;
  if (tracked) return tracked;
  const located = locateCube(frame);
  return located ? runFit(frame, options, located, null) : null;
}

function runFit(
  frame: FrameImage,
  options: FitOptions,
  located: ReturnType<typeof locateCube>,
  previous: CubePose | null
): { pose: CubePose; score: number } | null {
  const focal = frame.height / 2 / Math.tan(rad(options.fovDeg ?? DEFAULT_VERTICAL_FOV_DEG) / 2);
  const dark = darkMask(frame);
  const darkFloat = Float32Array.from(dark);
  const skinFloat = skinSource(frame);
  const allLevels = [
    { step: [rad(6), rad(6), rad(2), 4, 4, 0.4], blur: 4 },
    { step: [rad(3), rad(3), rad(1), 2, 2, 0.2], blur: 3 },
    { step: [rad(1.5), rad(1.5), rad(0.5), 1, 1, 0.1], blur: 2 },
    { step: [rad(0.6), rad(0.6), rad(0.25), 0.5, 0.5, 0.05], blur: 1 },
  ];
  const levels = previous && options.quick ? allLevels.slice(2) : allLevels;
  const evidence = levels.map(level => ({ dark: boxBlur(darkFloat, frame.width, frame.height, level.blur), skin: boxBlur(skinFloat, frame.width, frame.height, 1) }));

  let centreX = frame.width / 2;
  let centreY = frame.height / 2;
  let depth = 12;
  if (located) {
    const xs = [located.top, located.q, located.qr, located.r, located.pr, located.p];
    centreX = xs.reduce((sum, point) => sum + point.x, 0) / 6;
    centreY = xs.reduce((sum, point) => sum + point.y, 0) / 6;
    const height = Math.max(...xs.map(point => point.y)) - Math.min(...xs.map(point => point.y));
    depth = Math.max(4, (focal * 4.2) / Math.max(10, height));
  }
  const starts: Params[] = previous
    ? [[previous.yaw, previous.pitch, previous.roll, previous.u0, previous.v0, previous.depth]]
    : [-60, -45, -30].flatMap(yaw => [20, 32, 42].map((pitch): Params => [rad(yaw), rad(pitch), 0, centreX, centreY, depth]));

  let best: { params: Params; score: number } | null = null;
  for (const start of starts) {
    const params: Params = [...start];
    let score = -Infinity;
    levels.forEach((level, levelIndex) => {
      const evidenceLevel = evidence[levelIndex];
      score = poseScore(evidenceLevel, toPose(params, focal));
      for (let pass = 0; pass < 12; pass += 1) {
        let improved = false;
        for (let index = 0; index < 6; index += 1)
          for (const sign of [1, -1]) {
            params[index] += sign * level.step[index];
            const next = poseScore(evidenceLevel, toPose(params, focal));
            if (next > score + 1e-9) {
              score = next;
              improved = true;
            } else params[index] -= sign * level.step[index];
          }
        if (!improved) break;
      }
    });
    if (!best || score > best.score) best = { params, score };
  }
  if (!best || !Number.isFinite(best.score) || best.score < 0.15) return null;
  const pose = toPose(best.params, focal);
  // A tracked pose can still score against unrelated projected lines when
  // the modeled faces all point away or lie wholly outside the image. The
  // sticker reader has no possible observation; try fresh localization.
  if (!hasCameraFacingFaceInFrame(pose, frame.width, frame.height)) return null;
  if (!Number.isFinite(poseScore(evidence[evidence.length - 1], pose, true))) return null;
  return { pose, score: best.score };
}
