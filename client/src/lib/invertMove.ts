/** Nghịch đảo một nước xoay kiểu R, R', R2 (cả Rw, 3Uw…). Nước 2 là nghịch đảo của chính nó. */
export function invertMove(move: string): string {
  if (move.endsWith("2")) return move;
  return move.endsWith("'") ? move.slice(0, -1) : `${move}'`;
}

export const invertMoves = (moves: readonly string[]) => [...moves].reverse().map(invertMove);
