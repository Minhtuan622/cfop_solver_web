import type { ReconstructedMove } from "./reconstruction";

/** Nước đọc tự động có độ tin cậy dưới mức này được đánh dấu để người dùng kiểm tra. */
export const FLAG_BELOW = 0.6;

export const isFlagged = (move: ReconstructedMove): boolean => move.confidence < FLAG_BELOW;

/** Chỉ số (từ 0) của nước nghi ngờ kế tiếp sau `after` (-1 = từ đầu), quay vòng về đầu; null nếu không có nước nào bị đánh dấu. */
export function nextFlaggedIndex(moves: readonly ReconstructedMove[], after: number): number | null {
  for (let step = 1; step <= moves.length; step += 1) {
    const index = (((after + step) % moves.length) + moves.length) % moves.length;
    if (isFlagged(moves[index])) return index;
  }
  return null;
}
