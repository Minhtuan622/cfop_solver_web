import { formatSolveTime } from "@/lib/solveHistory";

/** Dạng gọn cho ô số liệu và câu chữ: bỏ phút bằng 0 và số 0 đứng đầu ("9.50", "1:05.20"). Mọi nơi hiện dạng gọn dùng hàm này. */
export function formatShortSolveTime(ms: number) {
  return formatSolveTime(ms).replace(/^00:0?/, "").replace(/^0(\d:)/, "$1");
}
