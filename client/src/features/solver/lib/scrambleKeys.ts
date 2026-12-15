/** Thêm một nước vào cuối chuỗi scramble, cách nước trước bằng một dấu cách. */
export function appendMove(value: string, move: string): string {
  const trimmed = value.replace(/\s+$/, "");
  return trimmed ? `${trimmed} ${move}` : move;
}

/** Bỏ nước cuối cùng của chuỗi scramble. */
export function removeLastMove(value: string): string {
  const moves = value.trim().split(/\s+/).filter(Boolean);
  moves.pop();
  return moves.join(" ");
}
