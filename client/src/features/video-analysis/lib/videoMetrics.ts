import type { ManualSession } from "./manualSession";
import { MOVE_TOKEN_PATTERN } from "./reconstruction";

export const VIDEO_GAP_THRESHOLD_MS = 400;

export const isRotationMove = (move: string) => /^[xyz](?:2|')?$/.test(move);

export type VideoGap = {
  /** Index of the last logged move before this gap, for seeking the video. */
  afterIndex: number;
  startMs: number;
  endMs: number;
  durationMs: number;
};

export type WrittenNotationCounts = { etm: number; stm: number; rotations: number };

/** Raw notation counts, not center-fixed solver/history move counts. */
export function countWrittenNotation(moves: readonly string[]): WrittenNotationCounts | null {
  if (!moves.length || !moves.every(move => MOVE_TOKEN_PATTERN.test(move))) return null;
  const rotations = moves.filter(isRotationMove).length;
  return { etm: moves.length, stm: moves.length - rotations, rotations };
}

export type VideoMetrics = {
  counts: WrittenNotationCounts | null;
  markedDurationMs: number | null;
  /** Only if every timestamp is ordered, finite, and within the marked range. */
  timingValid: boolean;
  stmPerSecond: number | null;
  /** Null when intervals cannot establish a gap (including point-only timestamps). */
  gaps: VideoGap[] | null;
};

/**
 * Count the actual tokens without combining, cancelling, or converting moves.
 * ETM: every token (including x/y/z) is one execution. STM: every layer turn
 * (outer/slice/wide), including half turns, is one; whole-cube rotation is zero.
 * Timing derives only from supplied marks; this function does NOT certify that
 * the moves or timestamps agree with the source footage.
 */
export function videoMetrics({ moves, startMs, endMs }: Pick<ManualSession, "moves" | "startMs" | "endMs">): VideoMetrics {
  const counts = countWrittenNotation(moves.map(item => item.move));
  const markedDurationMs = startMs !== null && endMs !== null && Number.isFinite(startMs) && Number.isFinite(endMs) && startMs >= 0 && endMs - startMs >= 1
    ? endMs - startMs : null;
  let previousEnd = startMs ?? 0;
  const timingValid = Boolean(counts && markedDurationMs !== null && moves.every(move => {
    const valid = Number.isFinite(move.startMs) && Number.isFinite(move.endMs) &&
      move.startMs >= previousEnd && move.endMs >= move.startMs && move.endMs <= endMs!;
    previousEnd = move.endMs;
    return valid;
  }));
  const stmPerSecond = timingValid && counts && markedDurationMs !== null ? counts.stm / (markedDurationMs / 1000) : null;
  let gaps: VideoGap[] | null = null;
  // A manually entered point timestamp (start=end) does not establish the
  // start/end of hand movement. Never interpret intervals of unknown length
  // as pauses, or count a marked pre/post-solve period as an inter-move gap.
  if (timingValid && moves.every(move => move.endMs > move.startMs)) {
    gaps = [];
    for (let index = 1; index < moves.length; index += 1) {
      const start = moves[index - 1].endMs;
      const end = moves[index].startMs;
      if (end - start >= VIDEO_GAP_THRESHOLD_MS) gaps.push({ afterIndex: index - 1, startMs: start, endMs: end, durationMs: end - start });
    }
  }
  return { counts, markedDurationMs, timingValid, stmPerSecond, gaps };
}
