import type { ReconstructedMove } from "./reconstruction";

/** Can the sequence be followed in video time? Distinct point marks are ordering
 * evidence, not evidence of turn duration. Tied end marks cannot distinguish
 * successive states in time. Overlap/reversed marks are not
 * silently sorted: that would change the reconstructed sequence. */
export function replayTimingValid(moves: readonly ReconstructedMove[]): boolean {
  let previousEnd = -1;
  return moves.every(move => {
    const valid = Number.isFinite(move.startMs) && Number.isFinite(move.endMs) &&
      move.startMs >= 0 && move.startMs >= previousEnd && move.endMs >= move.startMs && move.endMs > previousEnd;
    previousEnd = move.endMs;
    return valid;
  });
}

/** Count completed logged tokens at the video clock. Call only with validated ordering; no invented timing between tied tokens. */
export function replayCursor(moves: readonly ReconstructedMove[], timeMs: number): { step: number; inMove: boolean } {
  let low = 0;
  let high = moves.length;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (moves[middle].endMs <= timeMs) low = middle + 1;
    else high = middle;
  }
  const next = moves[low];
  return { step: low, inMove: Boolean(next && next.startMs <= timeMs && timeMs < next.endMs) };
}
