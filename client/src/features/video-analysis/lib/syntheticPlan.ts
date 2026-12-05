import { parseFastMoves } from "@/lib/fastCube";
import { layerTurnFor, type Face } from "./moveGeometry";
import { findLabelProblems, type LabelMove, type VideoLabel } from "./reconstruction";

export type Random = () => number;

/** PRNG mulberry32: cùng seed luôn ra cùng chuỗi số, để video tổng hợp tái tạo được. */
export function createRandom(seed: number): Random {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(value ^ (value >>> 15), 1 | value);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

function between(random: Random, min: number, max: number): number {
  return min + (max - min) * random();
}

function pick<T>(random: Random, items: readonly T[]): T {
  return items[Math.floor(random() * items.length)];
}

const SCRAMBLE_FACES = ["U", "D", "R", "L", "F", "B"] as const;
const SCRAMBLE_AXIS: Record<string, number> = { U: 0, D: 0, R: 1, L: 1, F: 2, B: 2 };

/** Scramble ngẫu nhiên theo move mặt: không lặp mặt liền nhau, không ba move liền cùng trục. */
export function randomMoveScramble(random: Random, length = 21): string {
  const moves: string[] = [];
  while (moves.length < length) {
    const face = pick(random, SCRAMBLE_FACES);
    const last = moves.at(-1)?.[0];
    const beforeLast = moves.at(-2)?.[0];
    if (face === last) continue;
    if (last && beforeLast && SCRAMBLE_AXIS[face] === SCRAMBLE_AXIS[last] && SCRAMBLE_AXIS[last] === SCRAMBLE_AXIS[beforeLast])
      continue;
    moves.push(face + pick(random, ["", "'", "2"]));
  }
  return moves.join(" ");
}

export type SolveSpeed = "slow" | "normal" | "fast";

/** Khoảng thời gian (ms) theo tốc độ: một phần tư vòng, nghỉ giữa hai move, nghỉ nhìn giữa hai phase. */
const SPEED_PROFILES: Record<SolveSpeed, { quarter: [number, number]; gap: [number, number]; look: [number, number] }> = {
  slow: { quarter: [220, 320], gap: [150, 400], look: [600, 1500] },
  normal: { quarter: [140, 220], gap: [60, 220], look: [300, 900] },
  fast: { quarter: [90, 140], gap: [20, 120], look: [150, 500] },
};

export type Hex = `#${string}`;

/** Tham số dựng hình cho một video tổng hợp; mỗi video đổi ngẫu nhiên để engine không học thuộc một kiểu cảnh. */
export type SyntheticRenderSettings = {
  width: number;
  height: number;
  fps: number;
  /** `fill`: tỉ lệ chiều cao khung hình mà khối chiếm; `offsetX/offsetY`: lệch khỏi tâm khung, theo tỉ lệ khung. */
  camera: {
    azimuthDeg: number;
    elevationDeg: number;
    fill: number;
    fovDeg: number;
    rollDeg: number;
    shakeDeg: number;
    offsetX: number;
    offsetY: number;
  };
  lighting: { ambient: number; key: number; keyAzimuthDeg: number; keyElevationDeg: number; tint: Hex };
  background: Hex;
  body: Hex;
  stickerGap: number;
  stickerColors: Record<Face, Hex>;
  /** Số khung con trộn lại mỗi frame để giả nhoè chuyển động; 1 là không nhoè. */
  motionBlurSamples: number;
  noise: number;
  wobbleDeg: number;
  /** Tay giả (lòng bàn tay hai bên, ngón cái trên mặt trước) che một phần sticker như video thật. */
  hands: { skin: Hex } | null;
  roughness: number;
};

const SKINS: readonly Hex[] = ["#f1c7a5", "#e0ac8a", "#c68863", "#8d5a3b", "#5c3a24"];

const BASE_STICKERS: Record<Face, [number, number, number]> = {
  U: [0, 0, 96],
  D: [52, 100, 52],
  F: [145, 100, 32],
  B: [218, 100, 38],
  R: [356, 85, 44],
  L: [24, 100, 52],
};

const BACKGROUNDS: readonly [number, number, number][] = [
  [30, 10, 82],
  [210, 8, 60],
  [28, 30, 38],
  [200, 12, 26],
  [90, 6, 70],
  [0, 0, 92],
];

const BODIES: readonly Hex[] = ["#111111", "#1a1a1a", "#262626"];

function hslHex(hue: number, saturation: number, lightness: number): Hex {
  const h = ((hue % 360) + 360) % 360;
  const s = Math.min(100, Math.max(0, saturation)) / 100;
  const l = Math.min(100, Math.max(0, lightness)) / 100;
  const channel = (offset: number) => {
    const k = (offset + h / 30) % 12;
    const value = l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(value * 255)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`;
}

export function randomRenderSettings(
  random: Random,
  { width, height, fps }: { width: number; height: number; fps: number }
): SyntheticRenderSettings {
  const stickerColors = Object.fromEntries(
    (Object.keys(BASE_STICKERS) as Face[]).map(face => {
      const [hue, saturation, lightness] = BASE_STICKERS[face];
      return [face, hslHex(hue + between(random, -4, 4), saturation - between(random, 0, 12), lightness + between(random, -6, 6))];
    })
  ) as Record<Face, Hex>;
  const [bgHue, bgSaturation, bgLightness] = pick(random, BACKGROUNDS);
  return {
    width,
    height,
    fps,
    camera: {
      azimuthDeg: between(random, 25, 65),
      elevationDeg: between(random, 22, 40),
      fill: between(random, 0.3, 0.6),
      fovDeg: between(random, 45, 60),
      rollDeg: between(random, -4, 4),
      shakeDeg: between(random, 0, 0.4),
      offsetX: between(random, -0.12, 0.12),
      offsetY: between(random, -0.08, 0.08),
    },
    lighting: {
      ambient: between(random, 0.45, 0.8),
      key: between(random, 0.6, 1.3),
      keyAzimuthDeg: between(random, -90, 90),
      keyElevationDeg: between(random, 30, 80),
      tint: hslHex(between(random, 25, 215), between(random, 0, 25), 92),
    },
    background: hslHex(bgHue + between(random, -10, 10), bgSaturation, bgLightness + between(random, -5, 5)),
    body: pick(random, BODIES),
    stickerGap: between(random, 0.04, 0.1),
    stickerColors,
    motionBlurSamples: pick(random, [1, 2, 3, 4]),
    noise: between(random, 0, 0.05),
    wobbleDeg: between(random, 0, 6),
    hands: random() < 0.6 ? { skin: pick(random, SKINS) } : null,
    roughness: between(random, 0.3, 0.7),
  };
}

export type SolutionPhase = { name: string; moves: readonly string[] };

export type TimelineOptions = { speed: SolveSpeed; holdBeforeMs?: number; holdAfterMs?: number };

/**
 * Gắn thời điểm cho từng move: giữ khối yên lúc đầu, xoay theo tốc độ đã chọn, nghỉ nhìn giữa các phase
 * (và thỉnh thoảng giữa phase), rồi giữ yên lúc cuối. Nước nửa vòng và xoay cả khối lâu hơn nước một phần tư.
 */
export function planTimeline(random: Random, phases: readonly SolutionPhase[], options: TimelineOptions) {
  const profile = SPEED_PROFILES[options.speed];
  const holdBeforeMs = options.holdBeforeMs ?? Math.round(between(random, 800, 1500));
  const holdAfterMs = options.holdAfterMs ?? Math.round(between(random, 800, 1500));
  const moves: Required<LabelMove>[] = [];
  const labelPhases: VideoLabel["phases"] = [];
  let clock = holdBeforeMs;
  phases.forEach((phase, phaseIndex) => {
    const tokens = phase.moves.flatMap(move => parseFastMoves(move));
    if (!tokens.length) return;
    if (phaseIndex > 0 && moves.length) clock += between(random, ...profile.look);
    const from = moves.length;
    tokens.forEach((move, index) => {
      const turn = layerTurnFor(move);
      if (!turn) throw new Error(`Unsupported move: ${move}`);
      if (index > 0) clock += between(random, ...profile.gap) + (random() < 0.12 ? between(random, 200, 700) : 0);
      const quarter = between(random, ...profile.quarter);
      const isRotation = turn.layers.length === 3;
      const duration = quarter * (Math.abs(turn.angle) > Math.PI / 2 ? 1.6 : 1) * (isRotation ? 1.3 : 1);
      const startMs = Math.round(clock);
      clock += duration;
      moves.push({ move, startMs, endMs: Math.round(clock) });
    });
    labelPhases.push({ name: phase.name, from, to: moves.length });
  });
  return { moves, phases: labelPhases, durationMs: Math.round(clock + holdAfterMs) };
}

export type SyntheticLabelInput = {
  id: string;
  seed: number;
  scramble: string;
  inspection: string;
  phases: readonly SolutionPhase[];
  video: { width: number; height: number; fps: number };
  speed: SolveSpeed;
};

/** Đáp án của một video tổng hợp: move kèm thời điểm, phase, và toàn bộ tham số dựng hình trong `render`. */
export function createSyntheticLabel(input: SyntheticLabelInput): VideoLabel & { render: SyntheticRenderSettings } {
  const random = createRandom(input.seed);
  const render = randomRenderSettings(random, input.video);
  const timeline = planTimeline(random, input.phases, { speed: input.speed });
  const label = {
    version: 1 as const,
    id: input.id,
    source: "synthetic" as const,
    scramble: input.scramble,
    inspection: input.inspection,
    moves: timeline.moves,
    phases: timeline.phases,
    video: { file: `${input.id}.webm`, ...input.video, durationMs: timeline.durationMs },
    render,
  };
  const problems = findLabelProblems(label);
  if (problems.length) throw new Error(`Invalid synthetic label ${input.id}: ${JSON.stringify(problems)}`);
  return label;
}
