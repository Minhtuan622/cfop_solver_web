import { formatSolveResult, formatSolveTime, type SolveHistoryEntry } from "@/lib/solveHistory";

/** Dạng gọn cho ô số liệu và câu chữ: bỏ phút bằng 0 và số 0 đứng đầu ("9.50", "1:05.20"). Mọi nơi hiện dạng gọn dùng hàm này. */
export function formatShortSolveTime(ms: number) {
  return trimZeroMinutes(formatSolveTime(ms));
}

/** Kết quả một lượt ở dạng gọn (giữ "+", "DNF", số nước FMC). */
export function formatShortSolveResult(entry: SolveHistoryEntry) {
  return trimZeroMinutes(formatSolveResult(entry));
}

const trimZeroMinutes = (text: string) => text.replace(/^00:0?/, "").replace(/^0(\d:)/, "$1");

/** Một khoảng thời gian tính bằng giây ("9.50", "72.30"): chặng, chênh lệch. Cắt xuống phần trăm giây như WCA, không làm tròn lên. */
export function formatSeconds(ms: number) {
  const centis = Math.floor(Math.floor(Math.abs(ms) + 1e-6) / 10);
  // Chênh lệch âm cũng cắt về phía 0, để mức nhanh hơn không bị phóng lên một phần trăm.
  return `${ms < 0 && centis > 0 ? "-" : ""}${(centis / 100).toFixed(2)}`;
}
