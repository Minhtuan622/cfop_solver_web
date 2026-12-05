import { MOVE_TOKEN_PATTERN } from "./reconstruction";

/** Ký hiệu gõ bằng tay → ký hiệu chuẩn một move (`Rw` → `r`, `R3` → `R'`, `R2'` → `R2`); `null` nếu không hợp lệ. */
export function normalizeMoveInput(text: string): string | null {
  const cleaned = text.trim().replace(/[’‘`´]/g, "'");
  const match = /^([URFDLBMESxyz]w?|[urfdlb])(\d*)('?)$/.exec(cleaned);
  if (!match) return null;
  const [, rawBase, digits, prime] = match;
  const base = rawBase.length === 2 ? rawBase[0].toLowerCase() : rawBase;
  if (rawBase.length === 2 && !"URFDLB".includes(rawBase[0])) return null;
  const turns = digits === "" ? 1 : Number(digits);
  if (!Number.isInteger(turns) || turns < 1 || turns > 4) return null;
  const quarters = (prime ? -turns : turns) % 4;
  const normalized = ((quarters % 4) + 4) % 4;
  if (normalized === 0) return null;
  const move = normalized === 2 ? `${base}2` : normalized === 3 ? `${base}'` : base;
  return MOVE_TOKEN_PATTERN.test(move) ? move : null;
}

export type MoveInputParse = { moves: string[]; invalid: string[] };

/** Tách một đoạn gõ/dán thành các move; những mảnh không hiểu được trả riêng để báo người dùng. */
export function parseMoveInput(text: string): MoveInputParse {
  const moves: string[] = [];
  const invalid: string[] = [];
  for (const piece of text.replace(/[(),]/g, " ").split(/\s+/).filter(Boolean)) {
    const move = normalizeMoveInput(piece);
    if (move) moves.push(move);
    else invalid.push(piece);
  }
  return { moves, invalid };
}

/** Ước lượng fps từ thời điểm các frame liên tiếp (giây); trung vị nên không bị một frame rớt làm lệch. */
export function estimateFps(frameTimes: readonly number[]): number | null {
  const gaps: number[] = [];
  for (let index = 1; index < frameTimes.length; index += 1) {
    const gap = frameTimes[index] - frameTimes[index - 1];
    if (gap > 0 && gap < 0.2) gaps.push(gap);
  }
  if (gaps.length < 3) return null;
  gaps.sort((left, right) => left - right);
  const fps = 1 / gaps[Math.floor(gaps.length / 2)];
  return fps >= 10 && fps <= 240 ? fps : null;
}
