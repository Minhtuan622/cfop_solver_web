import { applyFastMoves, SOLVED_FAST_STATE, stateFromScramble } from "@/lib/fastCube";
import { MAX_RECORDED_MOVES, type SolveHistoryEntry } from "@/lib/solveHistory";
import { deriveMarks, marksToSplits } from "@/features/timer/lib/solveMarks";
import { toCenterFixedMoves } from "./frameConvert";
import { BLOCKING_ISSUES, sessionIssues, type ManualSession } from "./manualSession";
import { videoMetrics } from "./videoMetrics";

export type VideoSolveDraft = Pick<
  SolveHistoryEntry,
  "elapsedMs" | "inspectionMs" | "input" | "inputKind" | "moves" | "solution" | "moveTimes" | "phaseSplits" | "eventId" | "source"
>;

/**
 * Đổi phiên dựng thành dữ liệu lưu vào lịch sử giải. Move được viết lại thành nước xoay mặt với tâm cố định của hướng WCA
 * (như smart cube báo), để cùng khung với `scramble` mà hộp phân tích và bộ so sánh với bộ giải đọc. Hướng cầm, slice,
 * wide và xoay cả khối trong lúc giải đều được gộp vào phép viết lại này. Thời điểm tính từ mốc bắt đầu.
 */
export function sessionToHistoryEntry(session: ManualSession): VideoSolveDraft | null {
  if (sessionIssues(session).some(issue => BLOCKING_ISSUES.has(issue))) return null;
  const timing = videoMetrics(session);
  if (timing.markedDurationMs === null) return null;
  const startMs = session.startMs!;
  const elapsedMs = Math.round(timing.markedDurationMs);
  const converted = toCenterFixedMoves(session.inspection, session.moves.map(item => item.move));
  if (!converted?.length || converted.length > MAX_RECORDED_MOVES) return null;
  const solution = converted.map(item => item.move);
  if (applyFastMoves(stateFromScramble(session.scramble), solution.join(" ")) !== SOLVED_FAST_STATE) return null;

  // Preserve the user's valid marked total and solved notation, but do not
  // turn contradictory source timestamps into measured CFOP evidence by
  // clipping or forcing order. This matches the video metrics trust boundary.
  const moveTimes = timing.timingValid
    ? converted.map(({ source }) => Math.round(session.moves[source].endMs - startMs))
    : undefined;
  const marks = moveTimes ? deriveMarks(session.scramble, solution) : null;
  return {
    elapsedMs,
    inspectionMs: 0,
    input: session.scramble.trim(),
    inputKind: "scramble",
    moves: solution.length,
    solution: solution.join(" "),
    ...(moveTimes ? { moveTimes } : {}),
    phaseSplits: marks && moveTimes ? marksToSplits(marks, moveTimes) : [],
    eventId: "333",
    source: "video",
  };
}
