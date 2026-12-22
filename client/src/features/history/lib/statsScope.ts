import type { SolveHistoryEntry } from "@/lib/solveHistory";
import { normalizeTimerEventId, type TimerEventId } from "@/lib/timerEvents";

/**
 * Khi danh sách đang gồm nhiều loại Rubik, trung bình và xu hướng trộn chung (6x6 với 3x3) không có nghĩa.
 * Lúc đó số liệu chỉ tính cho loại Rubik có nhiều lượt nhất; hoà thì lấy loại của lượt mới hơn.
 * Trả về null khi chỉ có một loại (hoặc không có lượt nào), nghĩa là dùng nguyên danh sách.
 */
export function statsScope(entries: readonly SolveHistoryEntry[]): { event: TimerEventId; entries: SolveHistoryEntry[] } | null {
  const counts = new Map<TimerEventId, number>();
  for (const entry of entries) {
    const event = normalizeTimerEventId(entry.eventId);
    counts.set(event, (counts.get(event) ?? 0) + 1);
  }
  if (counts.size <= 1) return null;
  let event: TimerEventId | null = null;
  // Map giữ thứ tự gặp đầu tiên, và danh sách xếp mới nhất trước, nên ">" giữ loại mới hơn khi hoà.
  for (const [id, count] of counts) if (event === null || count > (counts.get(event) ?? 0)) event = id;
  const chosen = event as TimerEventId;
  return { event: chosen, entries: entries.filter(entry => normalizeTimerEventId(entry.eventId) === chosen) };
}
