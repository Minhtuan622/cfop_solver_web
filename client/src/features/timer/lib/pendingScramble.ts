import type { PracticeDraw, PracticeSelection } from "@/features/timer/lib/practiceScrambles";

/**
 * Scramble đang chờ giải của tab này. Người tập có thể đã xoay khối thật theo nó,
 * nên rời trang rồi quay lại (hay tải lại) phải thấy đúng scramble đó.
 */
type PendingScramble = {
  eventId: string;
  practiceKind: PracticeSelection;
  scramble: string;
  draw: PracticeDraw | null;
};

const KEY = "cfop-timer-pending-scramble";

export function readPendingScramble(eventId: string, practiceKind: PracticeSelection): PendingScramble | null {
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(KEY) ?? "null") as PendingScramble | null;
    return saved?.scramble && saved.eventId === eventId && saved.practiceKind === practiceKind ? saved : null;
  } catch {
    return null;
  }
}

export function writePendingScramble(pending: PendingScramble | null) {
  try {
    if (pending) window.sessionStorage.setItem(KEY, JSON.stringify(pending));
    else window.sessionStorage.removeItem(KEY);
  } catch {
    // Trình duyệt chặn lưu trữ: chỉ mất việc giữ scramble.
  }
}
