import { parseFastMoves } from "@/lib/fastCube";

/** Ký hiệu đầu tiên làm bộ đọc scramble dừng lại: giữ đúng chữ người dùng gõ và vị trí của nó. */
export function unsupportedMove(scramble: string, message: string): { move: string; position: number } | null {
  const found = /^Unsupported move: (.+)$/.exec(message);
  if (!found) return null;
  const typed = scramble.replace(/[(),]/g, " ").split(/\s+/).filter(Boolean);
  const at = typed.findIndex(token => parseFastMoves(token)[0] === found[1]);
  return at < 0 ? null : { move: typed[at]!, position: at + 1 };
}
