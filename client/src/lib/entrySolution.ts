import { stateFromScramble, validateRecordedSolution } from "@/lib/fastCube";
import { initialStateFor, type SolveHistoryEntry } from "@/lib/solveHistory";
import { usesFastCubeValidation, supportsSolutionInput } from "@/lib/solutionNotation";
import { validateSolutionForEvent } from "@/lib/solutionValidation";
import { normalizeTimerEventId } from "@/lib/timerEvents";

export type EntrySolutionResult =
  | { ok: true; normalized: string; moveCount: number }
  | { ok: false; error: "unfinished" | "unsupported" };

/** Smart cube và video reconstruction ghi nước theo thế cầm WCA (U trắng, F xanh); lời giải gõ tay viết theo thế màu cross ở đáy. */
export function recordedInWcaFrame(entry: Pick<SolveHistoryEntry, "source" | "inputKind">) {
  return entry.inputKind === "scramble" && (entry.source === "smartcube" || entry.source === "video");
}

/** Khối ngay trước nước đầu tiên của lời giải, đúng thế cầm mà lời giải được viết. */
export function solutionStartState(entry: SolveHistoryEntry) {
  return recordedInWcaFrame(entry) ? stateFromScramble(entry.input) : initialStateFor(entry);
}

/** Kiểm tra solution của một lượt giải theo đúng event (3x3 dùng bộ kiểm nhanh, event khác dùng cubing.js). */
export async function validateEntrySolution(entry: SolveHistoryEntry, solution: string): Promise<EntrySolutionResult> {
  const eventId = normalizeTimerEventId(entry.eventId);
  if (!supportsSolutionInput(eventId)) return { ok: true, normalized: entry.solution, moveCount: entry.moves };
  if (usesFastCubeValidation(eventId)) {
    const result = validateRecordedSolution(solutionStartState(entry), solution);
    if (!result.valid && result.error !== "empty") return { ok: false, error: result.error === "unfinished" ? "unfinished" : "unsupported" };
    return { ok: true, normalized: result.normalized, moveCount: typeof result.moves === "number" ? result.moves : result.moves.length };
  }
  const result = await validateSolutionForEvent(eventId, entry.input, solution);
  if (!result.ok) return { ok: false, error: result.error };
  return { ok: true, normalized: result.normalized, moveCount: result.moves };
}
