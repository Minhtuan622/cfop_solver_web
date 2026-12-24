/**
 * Linh vật chạy đua theo nhịp kỷ lục single: nó về đích đúng lúc đồng hồ bằng kỷ lục.
 * Kỷ lục lấy theo nội dung đang chọn, bỏ lượt DNF và lượt trong phiên luyện case (đề dễ hơn).
 */
import { effectiveTime, isFmcEntry, SPLIT_PHASES, type SolveHistoryEntry, type SplitPhase } from "@/lib/solveHistory";

export type PacePhase = { phase: SplitPhase; end: number };
export type Pace = { ms: number; phases: PacePhase[] };

/** Tỉ lệ thời gian điển hình của một lượt CFOP, dùng khi kỷ lục không có mốc từng giai đoạn. */
const TYPICAL: PacePhase[] = [
  { phase: "Cross", end: 0.12 },
  { phase: "F2L", end: 0.62 },
  { phase: "OLL", end: 0.78 },
  { phase: "PLL", end: 1 },
];

function phasesOf(entry: SolveHistoryEntry): PacePhase[] {
  const marks = SPLIT_PHASES.map(phase => entry.phaseSplits.find(split => split.phase === phase)?.markedAtMs);
  let last = 0;
  const ends = marks.map((mark, index) => {
    if (index === marks.length - 1) return 1;
    const end = (mark ?? 0) / entry.elapsedMs;
    if (!(end > last && end < 1)) return null;
    last = end;
    return end;
  });
  return ends.every((end): end is number => end !== null) ? SPLIT_PHASES.map((phase, index) => ({ phase, end: ends[index]! })) : TYPICAL;
}

/** `entries` đã lọc đúng nội dung. Trả về null khi không nên chạy đua (FMC, MBLD, chưa có kỷ lục). */
export function paceOf(entries: readonly SolveHistoryEntry[], eventId: string, skipSessions: ReadonlySet<string> = new Set()): Pace | null {
  if (eventId === "333fm" || eventId === "333mbf") return null;
  let best: SolveHistoryEntry | null = null;
  let ms = Infinity;
  for (const entry of entries) {
    if (isFmcEntry(entry) || (entry.sessionId && skipSessions.has(entry.sessionId))) continue;
    const time = effectiveTime(entry);
    if (time !== null && time > 0 && time < ms) {
      best = entry;
      ms = time;
    }
  }
  if (!best) return null;
  // Mốc Cross/F2L/OLL/PLL chỉ có nghĩa với 3x3.
  return { ms, phases: eventId === "333" || eventId === "333oh" ? phasesOf(best) : [] };
}
