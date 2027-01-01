import { ColorPalette, fitCubePose, rgbToLab, sampleVisibleStickers, type CubePose, type FrameImage, type Rgb } from "../reader";
import { solveStartState, type ReconstructedMove } from "../lib/reconstruction";
import { segmentMotion, withRuns } from "./motionSegments";
import { searchMoves, type Observation, type SearchStep } from "./moveSearch";
import type { MotionSegments } from "./motionSegments";

export type ReconstructInput = {
  scramble: string;
  inspection: string;
  fps: number;
  frameCount: number;
  /** Khung hình đầy đủ (RGBA) tại một chỉ số, đọc tuần tự từ đầu tới cuối. */
  readFrame: (index: number) => FrameImage | Promise<FrameImage>;
  onProgress?: (done: number, total: number) => void;
};

export type ReconstructResult = {
  moves: ReconstructedMove[];
  /** Số đoạn đứng yên/chuyển động tìm được, để chẩn đoán. */
  stills: number;
  runs: number;
  threshold: number;
  /** Năng lượng thay đổi màu sticker của từng khung (chẩn đoán). */
  energies: number[];
  /** Số khung mất dấu khối (chẩn đoán). */
  lostFrames: number;
};

/** Hai quan sát lệch không quá số sticker này (đọc được ở cả hai) thì coi là cùng một dáng khối. */
export const SAME_LOOK = 0;

/** Số khung tối đa lấy trung bình quanh khung đại diện của một lần dừng. */
export const AVERAGE_FRAMES = 7;

export type Read = { rgb: Rgb; occluded: boolean }[] | null;

/** Trung bình màu sticker của nhiều khung đứng yên để giảm nhiễu; sticker bị che ở quá nửa số khung thì coi là bị che. */
export function averageReads(reads: readonly Read[]): Read {
  const usable = reads.filter((read): read is NonNullable<Read> => read !== null);
  if (!usable.length) return null;
  return Array.from({ length: 27 }, (_, facelet) => {
    const clear = usable.filter(read => !read[facelet].occluded);
    if (clear.length * 2 <= usable.length) return { rgb: usable[0][facelet].rgb, occluded: true };
    const rgb = [0, 1, 2].map(channel => clear.reduce((sum, read) => sum + read[facelet].rgb[channel], 0) / clear.length) as Rgb;
    return { rgb, occluded: false };
  });
}

/** Count differing shared stickers. A positive difference is evidence of
 * motion. When neither partial view contains all the other's visible
 * stickers, equal overlap alone does not establish equal looks: preserve the
 * interval and let search consider both a turn and stationarity. */
export function visibleDifference(a: Observation, b: Observation, comparePartialOverlap = true): number | null {
  let count = 0;
  let compared = 0;
  let onlyA = false;
  let onlyB = false;
  for (let i = 0; i < 27; i += 1) {
    if (a.letters[i] && b.letters[i]) {
      compared += 1;
      if (a.letters[i] !== b.letters[i]) count += 1;
    } else if (a.letters[i]) onlyA = true;
    else if (b.letters[i]) onlyB = true;
  }
  return !compared || (comparePartialOverlap && count === 0 && onlyA && onlyB) ? null : count;
}

export const MS_PER_MOVE_BOUND = 110;

/** Độ tin cậy của một bước: ít sticker lệch và phương án tốt nhì kém xa thì tin cậy cao. */
export function confidenceOf(mismatch: number, margin: number, moves: number): number {
  const fit = 1 - Math.min(1, mismatch / 4);
  const clear = Math.min(1, margin / 3);
  const crowded = moves > 1 ? 0.85 : 1;
  return Math.max(0, Math.min(1, (0.5 * fit + 0.5 * clear) * crowded));
}

/** An inconclusive comparison cannot directly establish motion. Mark any proposed
 * move in that interval for review, or its neighbouring move(s) if the search
 * chose stationarity. Never invent a move merely to carry a warning. */
export function confidenceForRun(steps: readonly SearchStep[], unknown: readonly boolean[], index: number): number {
  const step = steps[index];
  let review = unknown[index] ?? false;
  for (const direction of [-1, 1]) {
    for (let i = index + direction; i >= 0 && i < steps.length && !steps[i].moves.length; i += direction)
      if (unknown[i]) review = true;
  }
  const confidence = confidenceOf(step.mismatch, step.margin, step.moves.length);
  return review ? Math.min(0.5, confidence) : confidence;
}

/** Đọc mọi khung hình, đo mức đổi màu sticker và tách các lần dừng/chuyển động. Dùng chung cho cả bản biết scramble lẫn bản mù. */
export async function analyzeFrames(input: Pick<ReconstructInput, "fps" | "frameCount" | "readFrame" | "onProgress">) {
  const reads: Read[] = [];
  let pose: CubePose | undefined;
  for (let index = 0; index < input.frameCount; index += 1) {
    const frame = await input.readFrame(index);
    const fit = fitCubePose(frame, { previous: pose, quick: true });
    if (fit) pose = fit.pose;
    reads.push(fit ? sampleVisibleStickers(frame, fit.pose).map(sample => ({ rgb: sample.rgb, occluded: sample.occluded })) : null);
    input.onProgress?.(index + 1, input.frameCount);
  }
  const energies = reads.map((read, index) => (index ? stickerChange(reads[index - 1], read) : 0));
  // Khung đầu chưa có khung trước để so: lấy mức của khung kế, hoặc coi là chuyển động nếu không đọc được khối.
  if (energies.length > 1) energies[0] = reads[0] ? energies[1] : LOST_TRACK_ENERGY;
  const rawSegments = segmentMotion(energies);
  /** Các khung yên tĩnh nhất của một lần dừng, tối đa `AVERAGE_FRAMES`, để lấy trung bình. */
  const quietRead = (still: MotionSegments["stills"][number]): Read => {
    const frames: number[] = [];
    for (let i = still.from; i <= still.to; i += 1) if (energies[i] <= rawSegments.threshold) frames.push(i);
    frames.sort((a, b) => energies[a] - energies[b]);
    return averageReads((frames.length ? frames : [still.representative]).slice(0, AVERAGE_FRAMES).map(index => reads[index]));
  };
  return { reads, energies, rawSegments, quietRead, lostFrames: reads.filter(read => !read).length };
}

/**
 * Dựng lại danh sách move từ video đã biết scramble: tách đoạn chuyển động, đọc 27 sticker nhìn thấy ở mỗi lần khối đứng yên,
 * rồi beam search chọn move khớp quan sát và kết thúc ở khối đã giải. v1 chỉ xét xoay mặt; xoay cả khối hay slice làm các
 * quan sát không khớp và bước đó nhận độ tin cậy thấp.
 */
export async function reconstructVideo(input: ReconstructInput): Promise<ReconstructResult> {
  const { reads, energies, rawSegments, quietRead } = await analyzeFrames(input);
  const empty = (segments: { stills: unknown[]; runs: unknown[]; threshold: number }): ReconstructResult => ({
    moves: [],
    stills: segments.stills.length,
    runs: segments.runs.length,
    threshold: segments.threshold,
    energies,
    lostFrames: reads.filter(read => !read).length,
  });
  if (rawSegments.stills.length < 2) return empty(rawSegments);

  const startState = solveStartState(input.scramble, input.inspection);
  const first = quietRead(rawSegments.stills[0]);
  if (!first) return empty(rawSegments);
  const palette = new ColorPalette(first.flatMap((sample, facelet) => (sample.occluded ? [] : [{ letter: startState[facelet], rgb: sample.rgb }])));
  // A palette missing any face colour can misclassify newly exposed
  // stickers. Do not create additional hypotheses on such reads; retain the
  // existing comparison policy until all six labels have been calibrated.
  const comparePartialOverlap = palette.letters.length === 6;

  const observe = (still: MotionSegments["stills"][number]): Observation => {
    const read = quietRead(still);
    if (!read) return { letters: Array(27).fill(null) };
    const letters: (string | null)[] = [];
    const weights: number[] = [];
    for (const sample of read) {
      if (sample.occluded) {
        letters.push(null);
        weights.push(0);
        continue;
      }
      const { letter, margin } = palette.classify(sample.rgb);
      letters.push(letter === "?" ? null : letter);
      weights.push(Math.max(0.4, Math.min(1, 0.4 + margin / 12)));
    }
    return { letters, weights };
  };

  // Một "lần dừng" mà khối trông y hệt lần dừng trước là nhiễu chia đôi một lần dừng thật: nhập chúng lại.
  const stills: MotionSegments["stills"] = [rawSegments.stills[0]];
  const kept: Observation[] = [observe(rawSegments.stills[0])];
  for (const still of rawSegments.stills.slice(1)) {
    const observation = observe(still);
    const difference = visibleDifference(kept[kept.length - 1], observation, comparePartialOverlap);
    if (difference !== null && difference <= SAME_LOOK) {
      const previous = stills[stills.length - 1];
      const quieter = energies[still.representative] < energies[previous.representative] ? still.representative : previous.representative;
      const merged = { from: previous.from, to: still.to, representative: quieter };
      stills[stills.length - 1] = merged;
      kept[kept.length - 1] = observe(merged);
    } else {
      stills.push(still);
      kept.push(observation);
    }
  }
  const segments = { ...withRuns(stills), threshold: rawSegments.threshold };
  if (segments.stills.length < 2) return empty(segments);
  const observations = kept.slice(1);

  const maxMoves = segments.runs.map(run => Math.max(1, Math.min(3, Math.floor((((run.to - run.from + 1) * 1000) / input.fps) / MS_PER_MOVE_BOUND) + 1)));
  const allowStationary = segments.runs.map((_, i) => visibleDifference(kept[i], kept[i + 1], comparePartialOverlap) === null);
  const steps = searchMoves(startState, observations, { maxMoves, allowStationary });

  const moves: ReconstructedMove[] = [];
  steps.forEach((step, index) => {
    if (!step.moves.length) return;
    const run = segments.runs[index];
    const startMs = (run.from * 1000) / input.fps;
    const endMs = ((run.to + 1) * 1000) / input.fps;
    const slice = (endMs - startMs) / step.moves.length;
    const confidence = confidenceForRun(steps, allowStationary, index);
    step.moves.forEach((move, inRun) =>
      moves.push({ move, startMs: Math.round(startMs + slice * inRun), endMs: Math.round(startMs + slice * (inRun + 1)), confidence })
    );
  });
  return { moves, stills: segments.stills.length, runs: segments.runs.length, threshold: segments.threshold, energies, lostFrames: reads.filter(read => !read).length };
}

/** Mức đổi màu trung bình (Lab) của các sticker đọc được ở cả hai khung; mất dấu khối hoặc không còn sticker để so thì coi là đang chuyển động. */
export function stickerChange(previous: { rgb: Rgb; occluded: boolean }[] | null, current: { rgb: Rgb; occluded: boolean }[] | null): number {
  if (!previous || !current) return LOST_TRACK_ENERGY;
  let sum = 0;
  let count = 0;
  for (let i = 0; i < current.length; i += 1) {
    if (current[i].occluded || previous[i].occluded) continue;
    const a = rgbToLab(current[i].rgb);
    const b = rgbToLab(previous[i].rgb);
    sum += Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    count += 1;
  }
  return count >= 6 ? sum / count : LOST_TRACK_ENERGY;
}

export const LOST_TRACK_ENERGY = 50;
