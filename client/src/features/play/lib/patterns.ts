import { applyFastMoves, parseFastMoves, SOLVED_FAST_STATE } from "@/lib/fastCube";

export type PatternDifficulty = "easy" | "medium" | "hard";

export type PlayPattern = {
  id: string;
  nameVi: string;
  nameEn: string;
  /** Công thức từ khối đã giải; các công thức này đều được kiểm lại bằng test (xem patterns.test.ts). */
  algorithm: string;
};

/**
 * Danh sách hoa văn 3×3. Mỗi công thức là một chuỗi nước đi do mình tự viết ra và kiểm bằng mô hình khối,
 * không chép từ một trang nào, nên không dính điều khoản dùng lại của nguồn ngoài.
 */
export const PLAY_PATTERNS: readonly PlayPattern[] = [
  { id: "checkerboard", nameVi: "Bàn cờ", nameEn: "Checkerboard", algorithm: "R2 L2 U2 D2 F2 B2" },
  { id: "hourglass", nameVi: "Đồng hồ cát", nameEn: "Hourglass", algorithm: "U2 F2 M2 B2 M2 U2 M2" },
  { id: "h-pattern", nameVi: "Chữ H", nameEn: "H pattern", algorithm: "U2 F2 M2 B2 M2 D2 S2" },
  { id: "six-dots", nameVi: "Sáu chấm", nameEn: "Six dots", algorithm: "U D' R L' F B' U D'" },
  { id: "four-spots", nameVi: "Bốn chấm", nameEn: "Four spots", algorithm: "F2 B2 U D' R2 L2 U D'" },
  { id: "tetris", nameVi: "Tetris", nameEn: "Tetris", algorithm: "L R F B U' D' L' R'" },
  { id: "stripes", nameVi: "Sọc", nameEn: "Stripes", algorithm: "F U F R L2 B D' R D2 L D' B R2 L F U F" },
  { id: "cube-in-cube", nameVi: "Khối trong khối", nameEn: "Cube in cube", algorithm: "F L F U' R U F2 L2 U' L' B D' B' L2 U" },
  {
    id: "cube-in-cube-in-cube",
    nameVi: "Khối trong khối trong khối",
    nameEn: "Cube in cube in cube",
    algorithm: "U' L' U' F' R2 B' R F U B2 U B' L U' F U R F'",
  },
  { id: "anaconda", nameVi: "Trăn Anaconda", nameEn: "Anaconda", algorithm: "L U B' U' R L' B R' F B' D R D' F'" },
  { id: "python", nameVi: "Trăn Python", nameEn: "Python", algorithm: "F2 R' B' U R' L F' L F' B D' R B L2" },
  { id: "black-mamba", nameVi: "Rắn Mamba đen", nameEn: "Black mamba", algorithm: "R D L F' R L' D R' U D' B U' R' D'" },
  { id: "twister", nameVi: "Cơn lốc", nameEn: "Twister", algorithm: "F R' U L F2 L' U' R U L F2 L2 U L2" },
  { id: "turned-belt", nameVi: "Đai xoay", nameEn: "Turned belt", algorithm: "U2 D2" },
  { id: "four-bands", nameVi: "Bốn đai", nameEn: "Four bands", algorithm: "R2 L2 U2 D2" },
  { id: "face-and-slice", nameVi: "Mặt và lát cắt", nameEn: "Faces and slice", algorithm: "U2 D2 F2 M2" },
  { id: "three-columns", nameVi: "Ba cột", nameEn: "Three columns", algorithm: "R L" },
  { id: "cross-belts", nameVi: "Đai chéo", nameEn: "Cross belts", algorithm: "R2 F2 B2 E2" },
  {
    id: "checkered-superflip",
    nameVi: "Superflip kẻ ô",
    nameEn: "Checkered superflip",
    algorithm: "U R2 F B R B2 R U2 L B2 R U' D' R2 F R' L B2 U2 F2 R2 L2 U2 D2 F2 B2",
  },
  { id: "plus", nameVi: "Dấu cộng", nameEn: "Plus", algorithm: "U F B' L2 U2 L2 F' B U2 L2 U" },
  {
    // Mỗi mặt: tâm và bốn góc giữ màu mặt, bốn cạnh mang màu của một mặt kề (khác bàn cờ, nơi cạnh mang màu đối diện).
    id: "x-pattern",
    nameVi: "Chữ X",
    nameEn: "X pattern",
    algorithm: "L2 D B2 F2 L2 R2 U B2 D2 B2 U2 R B' F' D' U L' R' D2 U2 F'",
  },
  { id: "bars", nameVi: "Thanh ngang dọc", nameEn: "Crossed bars", algorithm: "U2 D2 M2 E2" },
  { id: "superflip", nameVi: "Superflip", nameEn: "Superflip", algorithm: "U R2 F B R B2 R U2 L B2 R U' D' R2 F R' L B2 U2 F2" },
];

export const PATTERN_DIFFICULTIES: readonly PatternDifficulty[] = ["easy", "medium", "hard"];

export function patternMoveCount(pattern: Pick<PlayPattern, "algorithm">): number {
  return parseFastMoves(pattern.algorithm).length;
}

/** Dễ: tối đa 10 nước. Vừa: 11–20. Khó: trên 20. */
export function patternDifficulty(moves: number): PatternDifficulty {
  if (moves <= 10) return "easy";
  if (moves <= 20) return "medium";
  return "hard";
}

const stateCache = new Map<string, string>();

export function patternState(pattern: Pick<PlayPattern, "id" | "algorithm">): string {
  const cached = stateCache.get(pattern.id);
  if (cached) return cached;
  const state = applyFastMoves(SOLVED_FAST_STATE, pattern.algorithm);
  stateCache.set(pattern.id, state);
  return state;
}

export function findPattern(id: string | null | undefined): PlayPattern | undefined {
  if (!id) return undefined;
  return PLAY_PATTERNS.find(pattern => pattern.id === id);
}

export function patternSharePath(id: string): string {
  return `/play?pattern=${encodeURIComponent(id)}`;
}

/** Đọc `?pattern=<id>` từ query string; id lạ trả về null. */
export function readPatternParam(search: string): string | null {
  const id = new URLSearchParams(search).get("pattern");
  return findPattern(id) ? id : null;
}

const ROTATION_SEQUENCES: readonly string[] = (() => {
  const seen = new Map<string, string>([[SOLVED_FAST_STATE, ""]]);
  let frontier = [SOLVED_FAST_STATE];
  while (frontier.length) {
    const next: string[] = [];
    for (const state of frontier) {
      for (const turn of ["x", "y", "z"]) {
        const moved = applyFastMoves(state, turn);
        if (seen.has(moved)) continue;
        seen.set(moved, `${seen.get(state)} ${turn}`.trim());
        next.push(moved);
      }
    }
    frontier = next;
  }
  return Array.from(seen.values());
})();

/** Khối đang xoay có trùng hoa văn không, kể cả khi người dùng đã xoay cả khối (x, y, z). */
export function matchesPatternAnyRotation(state: string, target: string): boolean {
  if (state === target) return true;
  return ROTATION_SEQUENCES.some(sequence => (sequence ? applyFastMoves(state, sequence) : state) === target);
}
