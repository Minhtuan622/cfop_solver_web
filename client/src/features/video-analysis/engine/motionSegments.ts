export type GrayFrame = { data: Uint8Array | Uint8ClampedArray; width: number; height: number };

/** Năng lượng chuyển động của từng khung: sai khác tuyệt đối trung bình với khung trước (khung đầu là 0). */
export function motionEnergies(frames: readonly GrayFrame[]): number[] {
  return frames.map((frame, index) => {
    if (!index) return 0;
    const previous = frames[index - 1].data;
    let sum = 0;
    for (let i = 0; i < frame.data.length; i += 1) sum += Math.abs(frame.data[i] - previous[i]);
    return sum / frame.data.length;
  });
}

export type MotionSegments = {
  /** Đoạn đứng yên (chỉ số khung, gồm hai đầu) kèm khung ít chuyển động nhất làm đại diện. */
  stills: { from: number; to: number; representative: number }[];
  /** Đoạn chuyển động nằm giữa hai đoạn đứng yên liên tiếp (chỉ số khung bắt đầu/kết thúc, gồm hai đầu). */
  runs: { from: number; to: number }[];
  threshold: number;
};

export type SegmentOptions = {
  /** Số khung đứng yên liên tiếp tối thiểu để tính là một lần dừng. */
  minStillFrames?: number;
  /** Ngưỡng cố định; mặc định tự suy ra từ phân bố năng lượng. */
  threshold?: number;
  /** Một đợt chuyển động có đỉnh năng lượng thấp hơn `peakFactor × threshold` bị coi là nhiễu và nhập vào đoạn đứng yên. */
  peakFactor?: number;
  /** Lọc trung vị 3 khung trước khi cắt ngưỡng: bớt nhiễu nhưng làm mất các lần dừng chỉ dài một khung giữa hai move nhanh. */
  smooth?: boolean;
};

function percentile(values: readonly number[], fraction: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(fraction * sorted.length))] ?? 0;
}

/** Ngưỡng tự động: nằm giữa mức nền (đứng yên, nhiễu và rung nhẹ) và mức chuyển động điển hình, nghiêng về phía nền. */
export function autoThreshold(energies: readonly number[]): number {
  const floor = percentile(energies, 0.2);
  const motion = percentile(energies, 0.9);
  return floor + 0.18 * Math.max(0, motion - floor) + 0.05;
}

/** Lọc trung vị 3 khung: bỏ các đỉnh nhiễu một khung trong đoạn đứng yên và các khung lặng một khung giữa chuyển động. */
export function medianFilter3(values: readonly number[]): number[] {
  return values.map((value, index) => {
    const a = values[index - 1] ?? value;
    const b = values[index + 1] ?? value;
    return Math.max(Math.min(a, value), Math.min(Math.max(a, value), b));
  });
}

/**
 * Tách video thành các đoạn đứng yên và đoạn chuyển động. Mỗi đoạn chuyển động chứa một hoặc vài move liền nhau;
 * đoạn đứng yên đầu tiên là lúc chưa bắt đầu giải, đoạn cuối là sau khi xong.
 */
export function segmentMotion(rawEnergies: readonly number[], options: SegmentOptions = {}): MotionSegments {
  const energies = options.smooth ? medianFilter3(rawEnergies) : rawEnergies;
  const threshold = options.threshold ?? autoThreshold(energies);
  const minStill = options.minStillFrames ?? 2;
  const still = energies.map(value => value <= threshold);
  // Đợt "chuyển động" chỉ toàn khung năng lượng thấp là nhiễu hoặc rung nhẹ, không phải một move.
  const peak = (options.peakFactor ?? 1) * threshold;
  for (let i = 0; i < still.length; ) {
    if (still[i]) {
      i += 1;
      continue;
    }
    let end = i;
    while (end + 1 < still.length && !still[end + 1]) end += 1;
    let top = 0;
    for (let k = i; k <= end; k += 1) top = Math.max(top, energies[k]);
    if (top < peak) for (let k = i; k <= end; k += 1) still[k] = true;
    i = end + 1;
  }
  const stills: MotionSegments["stills"] = [];
  let start = -1;
  const close = (end: number) => {
    if (start < 0 || end - start + 1 < minStill) return;
    let representative = start;
    for (let i = start; i <= end; i += 1) if (energies[i] < energies[representative]) representative = i;
    stills.push({ from: start, to: end, representative });
  };
  for (let i = 0; i < still.length; i += 1) {
    if (still[i]) {
      if (start < 0) start = i;
    } else {
      close(i - 1);
      start = -1;
    }
  }
  close(still.length - 1);
  return { ...withRuns(stills), threshold };
}

/** Các đoạn chuyển động nằm giữa hai đoạn đứng yên liên tiếp. */
export function withRuns(stills: MotionSegments["stills"]): Pick<MotionSegments, "stills" | "runs"> {
  return { stills, runs: stills.slice(1).map((next, index) => ({ from: stills[index].to + 1, to: next.from - 1 })) };
}
