import { randomThreeByThreeScramble } from "@/lib/cubeScramble";
import { randomTwoByTwoScramble } from "@/lib/twoByTwoScramble";
import { fallbackScramble } from "@/lib/fallbackScrambles";
import { applyFastMoves, SOLVED_FAST_STATE, stateFromScramble } from "@/lib/fastCube";
import { applyNxnMoves, isNxnSolved, nxnSolvedState, nxnStateFromScramble, parseNxnMove } from "@/lib/nxnCube";
import { readStoredJson, writeStoredValue } from "@/lib/browserStorage";
import { facesUniform } from "./playCube";

export type PlayPuzzle = "333" | "222" | "444";

export const PLAY_PUZZLES: readonly PlayPuzzle[] = ["333", "222", "444"];
export const DEFAULT_PLAY_PUZZLE: PlayPuzzle = "333";

const PUZZLE_KEY = "cfop-play-puzzle-v1";

export function isPlayPuzzle(value: unknown): value is PlayPuzzle {
  return typeof value === "string" && (PLAY_PUZZLES as readonly string[]).includes(value);
}

export function playPuzzleLabel(puzzle: PlayPuzzle) {
  return puzzle === "222" ? "2×2" : puzzle === "444" ? "4×4" : "3×3";
}

/** Số khối mỗi cạnh của mô hình 3D. */
export function playDimension(puzzle: PlayPuzzle): 2 | 3 | 4 {
  return puzzle === "222" ? 2 : puzzle === "444" ? 4 : 3;
}

/** 3×3 và 4×4 có tầng trái/phải chọn được (nước rộng); 2×2 thì không. */
export function usesLayerSelection(puzzle: PlayPuzzle) {
  return puzzle !== "222";
}

/** Số tầng tối đa mỗi tay xoay cùng lúc: 3×3 là 2 (r), 4×4 là 3 (3Rw). */
export function maxLayerFor(puzzle: PlayPuzzle) {
  return puzzle === "444" ? 3 : 2;
}

export function randomPlayScramble(puzzle: PlayPuzzle): string {
  if (puzzle === "222") return randomTwoByTwoScramble();
  // 4×4: 40 nước ngẫu nhiên tức thì (scramble trạng thái ngẫu nhiên của cubing.js mất vài giây mới có).
  if (puzzle === "444") return fallbackScramble("444");
  return randomThreeByThreeScramble();
}

/** Trạng thái đã giải của khối: chuỗi nhãn dán (54 ký tự cho 2×2 và 3×3, 96 cho 4×4). */
export function playSolvedState(puzzle: PlayPuzzle): string {
  return puzzle === "444" ? nxnSolvedState(4) : SOLVED_FAST_STATE;
}

export function playApplyMoves(puzzle: PlayPuzzle, state: string, moves: string): string {
  return puzzle === "444" ? applyNxnMoves(4, state, moves) : applyFastMoves(state, moves);
}

export function playStateFromScramble(puzzle: PlayPuzzle, scramble: string): string {
  return puzzle === "444" ? nxnStateFromScramble(4, scramble) : stateFromScramble(scramble);
}

/** Tuỳ chọn bộ phím theo khối. */
export function playKeyOptions(puzzle: PlayPuzzle) {
  return { maxLayer: maxLayerFor(puzzle), innerSlices: puzzle === "444" };
}

// 2×2 chạy trên bộ trạng thái 54 nhãn của 3×3 và chỉ tính 4 nhãn góc của mỗi mặt:
// nước xoay mặt hoán vị các góc y hệt một khối 2×2 thật, cạnh và tâm bị ẩn nên không ảnh hưởng.
const CORNER_STICKERS = [0, 2, 6, 8];

export function isPlaySolved(puzzle: PlayPuzzle, state: string): boolean {
  if (puzzle === "333") return facesUniform(state);
  if (puzzle === "444") return isNxnSolved(4, state);
  if (state.length !== 54) return false;
  for (let face = 0; face < 6; face += 1) {
    const first = state[face * 9 + CORNER_STICKERS[0]!];
    for (const sticker of CORNER_STICKERS) if (state[face * 9 + sticker] !== first) return false;
  }
  return true;
}

/** 2×2 chỉ có nước xoay mặt và xoay cả khối; 4×4 nhận nước mặt, rộng, lớp trong; M, E, S không có ở khối chẵn. */
export function isPlayMoveAllowed(puzzle: PlayPuzzle, move: string, rotation: boolean): boolean {
  if (puzzle === "333") return true;
  if (puzzle === "444") return parseNxnMove(4, move) !== null;
  return rotation ? /^[xyz]['2]?$/.test(move) : /^[URFDLB]['2]?$/.test(move);
}

export function readPlayPuzzle(): PlayPuzzle {
  const stored = readStoredJson<unknown>(PUZZLE_KEY, DEFAULT_PLAY_PUZZLE);
  return isPlayPuzzle(stored) ? stored : DEFAULT_PLAY_PUZZLE;
}

export function writePlayPuzzle(puzzle: PlayPuzzle) {
  writeStoredValue(PUZZLE_KEY, JSON.stringify(puzzle));
}
