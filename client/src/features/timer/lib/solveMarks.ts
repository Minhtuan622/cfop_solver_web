/**
 * Mốc giai đoạn CFOP của một lượt giải, tính lại từ chuỗi nước đã ghi (không
 * cần cube báo lúc giải): mặt làm cross là mặt bất kỳ trong 6 mặt, F2L tách
 * thành bốn cặp, rồi OLL và PLL.
 *
 * Smart cube báo nước đi theo tâm cố định (xoay cả khối không sinh nước), nên
 * khối khung luôn là khung tâm. Với mỗi mặt X ta xoay + đổi nhãn màu để X thành
 * mặt D, rồi dùng cùng bộ kiểm tra vị trí như cross ở D.
 */
import {
  SOLVED_FAST_STATE,
  applyFastMoves,
  stateFromScramble,
  isSolvedAnyOrientation,
  parseFastMoves,
  fastMovePermutation,
} from "@/lib/fastCube";
import type { SolvePhaseSplit } from "@/lib/solveHistory";

export type CrossFace = "U" | "R" | "F" | "D" | "L" | "B";
export const CROSS_FACES: readonly CrossFace[] = ["D", "U", "F", "B", "R", "L"];

/** Phép xoay cả khối đưa mặt X về D. */
const TO_BOTTOM: Record<CrossFace, string> = {
  D: "",
  U: "x2",
  F: "x'",
  B: "x",
  R: "z",
  L: "z'",
};

const relabelCache = new Map<CrossFace, Record<string, string>>();

/** Bảng đổi nhãn: sau khi xoay, màu ở vị trí i đổi lại thành màu của mặt tại vị trí đó. */
function relabelFor(face: CrossFace) {
  let table = relabelCache.get(face);
  if (!table) {
    const rotated = rotate(SOLVED_FAST_STATE, face);
    table = {};
    for (let index = 0; index < 54; index += 1) table[rotated[index]] = SOLVED_FAST_STATE[index];
    relabelCache.set(face, table);
  }
  return table;
}

function rotate(state: string, face: CrossFace) {
  return TO_BOTTOM[face] ? applyFastMoves(state, TO_BOTTOM[face]) : state;
}

/**
 * Đưa trạng thái về khung "cross ở D": xoay mặt `face` xuống D và đổi nhãn để
 * khối đã giải vẫn là `SOLVED_FAST_STATE`.
 */
export function normalizeState(state: string, face: CrossFace) {
  if (face === "D") return state;
  const table = relabelFor(face);
  let out = "";
  for (const char of rotate(state, face)) out += table[char] ?? char;
  return out;
}

// Vị trí sticker (URFDLB) của từng mảnh trong khung "cross ở D".
const CROSS_STICKERS = [28, 25, 32, 16, 34, 52, 30, 43];
const SLOT_STICKERS = [
  [29, 15, 26, 23, 12], // DRF + FR
  [27, 24, 44, 21, 41], // DFL + FL
  [35, 51, 17, 48, 14], // DBR + BR
  [33, 42, 53, 50, 39], // DLB + BL
] as const;
const U_FACE = [0, 1, 2, 3, 4, 5, 6, 7, 8];

const matches = (state: string, indices: readonly number[]) =>
  indices.every(index => state[index] === SOLVED_FAST_STATE[index]);

export function isCrossSolved(state: string) {
  return matches(state, CROSS_STICKERS);
}
export function solvedPairCount(state: string) {
  return SLOT_STICKERS.filter(stickers => matches(state, stickers)).length;
}

export const F2L_SLOTS = ["FR", "FL", "BR", "BL"] as const;
export type F2LSlot = (typeof F2L_SLOTS)[number];
/** Identity of each fully solved slot, not just the number of slots. */
export function solvedPairSlots(state: string): F2LSlot[] {
  return F2L_SLOTS.filter((_, index) => matches(state, SLOT_STICKERS[index]));
}
export function isLastLayerOriented(state: string) {
  return U_FACE.every(index => state[index] === "U");
}

/** Mốc theo số nước đã đi (chỉ số trạng thái, 0 = chưa đi nước nào). */
export type SolveMarks = {
  face: CrossFace;
  cross: number;
  /** Số nước đã đi khi xong cặp thứ 1…4. */
  pairs: [number, number, number, number];
  oll: number;
  total: number;
};

function marksForFace(states: readonly string[], face: CrossFace): SolveMarks | null {
  const normalized = states.map(state => normalizeState(state, face));
  let cross = -1;
  const pairs: number[] = [];
  let oll = -1;
  for (let index = 0; index < normalized.length; index += 1) {
    const state = normalized[index];
    if (!isCrossSolved(state)) continue;
    if (cross < 0) cross = index;
    const count = solvedPairCount(state);
    while (pairs.length < Math.min(count, 4)) pairs.push(index);
    // Earlier F2L completion is not enough: all four slots must also
    // be solved at the state whose top face is oriented.
    if (count === 4 && oll < 0 && isLastLayerOriented(state)) {
      oll = index;
      break;
    }
  }
  if (cross < 0 || pairs.length < 4 || oll < 0) return null;
  return {
    face,
    cross,
    pairs: pairs as SolveMarks["pairs"],
    oll,
    total: states.length - 1,
  };
}

/**
 * Tính mốc cho mọi mặt rồi chọn mặt có F2L xong sớm nhất (mặt đối diện cross
 * chỉ "xong F2L" khi gần như cả khối đã giải). Trả `null` nếu không giải theo
 * kiểu CFOP trên mặt nào.
 */
export function deriveMarks(scramble: string, moves: readonly string[]): SolveMarks | null {
  if (!moves.length) return null;
  let states: string[];
  try {
    const initial = stateFromScramble(scramble);
    states = [initial];
    let current = initial;
    for (const move of moves) {
      current = applyFastMoves(current, move);
      states.push(current);
    }
    // OLL completion (or an earlier solved state) does not prove PLL is
    // finished at the recorded end. Never derive complete-solve marks from
    // a replay that still leaves the cube unsolved.
    if (!isSolvedAnyOrientation(current)) return null;
  } catch {
    return null;
  }
  let best: SolveMarks | null = null;
  for (const face of CROSS_FACES) {
    const marks = marksForFace(states, face);
    if (!marks) continue;
    if (
      !best ||
      marks.pairs[3] < best.pairs[3] ||
      (marks.pairs[3] === best.pairs[3] && marks.cross < best.cross)
    )
      best = marks;
  }
  return best;
}

/** Bốn mốc Cross / F2L / OLL / PLL để lưu cùng lượt giải (cùng định dạng smart cube lúc giải). */
export function marksToSplits(marks: SolveMarks, moveTimes: readonly number[]): SolvePhaseSplit[] {
  const at = (count: number) => (count <= 0 ? 0 : (moveTimes[count - 1] ?? 0));
  const cross = at(marks.cross);
  const f2l = at(marks.pairs[3]);
  const oll = at(marks.oll);
  const end = at(marks.total);
  return [
    { phase: "Cross", markedAtMs: cross, elapsedMs: cross },
    { phase: "F2L", markedAtMs: f2l, elapsedMs: f2l - cross },
    { phase: "OLL", markedAtMs: oll, elapsedMs: oll - f2l },
    { phase: "PLL", markedAtMs: end, elapsedMs: end - oll },
  ];
}

/** A whitespace token carrying one timestamp must identify exactly one
 * supported move. Formatting aliases are fine; a punctuation-only token or
 * grouped notation cannot establish individual turn timing. */
export function canonicalTimedMoves(tokens: readonly string[]): string[] | null {
  const moves: string[] = [];
  for (const token of tokens) {
    const parsed = parseFastMoves(token);
    if (parsed.length !== 1 || !Array.isArray(fastMovePermutation(parsed[0]))) return null;
    moves.push(parsed[0]);
  }
  return moves;
}

/**
 * Check retained Smart Cube marks against their actual replay. Only normalize
 * candidate states at the three marked timestamps (rather than all six faces
 * at every move). Equal timestamps within a notification batch can identify
 * more than one state, but a common completed-phase face must exist.
 */
export function recordedPhaseBoundariesAgree(
  scramble: string,
  moves: readonly string[],
  moveTimes: readonly number[],
  splits: readonly SolvePhaseSplit[],
): boolean {
  if (!moves.length || moveTimes.length !== moves.length || splits.length !== 4 ||
      moveTimes[0] > 2 || moveTimes.some((at, i) => !Number.isFinite(at) || at < 0 || (i > 0 && at < moveTimes[i - 1])) ||
      Math.abs(moveTimes[moveTimes.length - 1] - splits[3].markedAtMs) > 2) return false;
  const timedMoves = canonicalTimedMoves(moves);
  if (!timedMoves) return false;
  const matchingFaces = [new Set<CrossFace>(), new Set<CrossFace>(), new Set<CrossFace>()];
  try {
    let state = stateFromScramble(scramble);
    for (let index = 0; index < moves.length; index += 1) {
      state = applyFastMoves(state, timedMoves[index]);
      const at = moveTimes[index];
      const candidates = matchingFaces.map((_, phase) => Math.abs(at - splits[phase].markedAtMs) <= 2);
      if (!candidates.some(Boolean)) continue;
      for (const face of CROSS_FACES) {
        const normalized = normalizeState(state, face);
        if (!isCrossSolved(normalized)) continue;
        if (candidates[0]) matchingFaces[0].add(face);
        if (solvedPairCount(normalized) !== 4) continue;
        if (candidates[1]) matchingFaces[1].add(face);
        if (candidates[2] && isLastLayerOriented(normalized)) matchingFaces[2].add(face);
      }
    }
    return isSolvedAnyOrientation(state) &&
      CROSS_FACES.some(face => matchingFaces.every(matches => matches.has(face)));
  } catch {
    return false;
  }
}
