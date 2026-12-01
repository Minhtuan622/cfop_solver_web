import { randomThreeByThreeScramble } from "@/lib/cubeScramble";
import { randomTwoByTwoScramble } from "@/lib/twoByTwoScramble";
import { readStoredJson, writeStoredValue } from "@/lib/browserStorage";
import { facesUniform } from "./playCube";

export type PlayPuzzle = "333" | "222";

export const PLAY_PUZZLES: readonly PlayPuzzle[] = ["333", "222"];
export const DEFAULT_PLAY_PUZZLE: PlayPuzzle = "333";

const PUZZLE_KEY = "cfop-play-puzzle-v1";

export function isPlayPuzzle(value: unknown): value is PlayPuzzle {
  return typeof value === "string" && (PLAY_PUZZLES as readonly string[]).includes(value);
}

export function playPuzzleLabel(puzzle: PlayPuzzle) {
  return puzzle === "222" ? "2×2" : "3×3";
}

/** Số khối mỗi cạnh của mô hình 3D. */
export function playDimension(puzzle: PlayPuzzle): 2 | 3 {
  return puzzle === "222" ? 2 : 3;
}

/** Chỉ 3×3 có tầng trái/phải chọn được (nước rộng, slice). */
export function usesLayerSelection(puzzle: PlayPuzzle) {
  return puzzle === "333";
}

export function randomPlayScramble(puzzle: PlayPuzzle): string {
  return puzzle === "222" ? randomTwoByTwoScramble() : randomThreeByThreeScramble();
}

// 2×2 chạy trên bộ trạng thái 54 nhãn của 3×3 và chỉ tính 4 nhãn góc của mỗi mặt:
// nước xoay mặt hoán vị các góc y hệt một khối 2×2 thật, cạnh và tâm bị ẩn nên không ảnh hưởng.
const CORNER_STICKERS = [0, 2, 6, 8];

export function isPlaySolved(puzzle: PlayPuzzle, state: string): boolean {
  if (puzzle === "333") return facesUniform(state);
  if (state.length !== 54) return false;
  for (let face = 0; face < 6; face += 1) {
    const first = state[face * 9 + CORNER_STICKERS[0]!];
    for (const sticker of CORNER_STICKERS) if (state[face * 9 + sticker] !== first) return false;
  }
  return true;
}

/** 2×2 chỉ có nước xoay mặt và xoay cả khối; nước rộng, slice không có nghĩa. */
export function isPlayMoveAllowed(puzzle: PlayPuzzle, move: string, rotation: boolean): boolean {
  if (puzzle === "333") return true;
  return rotation ? /^[xyz]['2]?$/.test(move) : /^[URFDLB]['2]?$/.test(move);
}

export function readPlayPuzzle(): PlayPuzzle {
  const stored = readStoredJson<unknown>(PUZZLE_KEY, DEFAULT_PLAY_PUZZLE);
  return isPlayPuzzle(stored) ? stored : DEFAULT_PLAY_PUZZLE;
}

export function writePlayPuzzle(puzzle: PlayPuzzle) {
  writeStoredValue(PUZZLE_KEY, JSON.stringify(puzzle));
}
