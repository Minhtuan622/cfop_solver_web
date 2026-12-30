import { MAX_RECORDED_MOVES, type SolveHistoryEntry } from "@/lib/solveHistory";
import { canonicalTimedMoves, deriveMarks, marksToSplits } from "./solveMarks";

/** Saved video records retain only converted move-end timestamps, not the
 * original intervals. Derive replay-qualified phase endpoints without
 * inventing recognition/turn duration or allocating the marked trailing time. */
export function videoEndpointEvidence(entry: SolveHistoryEntry) {
  if (entry.source !== "video" || entry.eventId !== "333" || entry.inputKind !== "scramble" ||
      !Number.isFinite(entry.elapsedMs) || entry.elapsedMs <= 0 || !entry.solution.trim()) return null;
  const tokens = entry.solution.trim().split(/\s+/);
  const times = entry.moveTimes;
  if (!times || tokens.length > MAX_RECORDED_MOVES || times.length !== tokens.length ||
      times.some((at, index) => !Number.isFinite(at) || at < 0 || at > entry.elapsedMs || (index > 0 && at < times[index - 1]))) return null;
  const moves = canonicalTimedMoves(tokens);
  if (!moves) return null;
  const marks = deriveMarks(entry.input, moves);
  if (!marks) return null;
  return { marks, splits: marksToSplits(marks, times) };
}
