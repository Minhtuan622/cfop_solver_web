import { applyFastMoves, SOLVED_FAST_STATE } from "@/lib/fastCube";
import {
  alignedAfter,
  applyOps,
  Cube,
  cornerSolved,
  LblUnsolvableError,
  searchOps,
  simplifyMoves,
  solveCorners,
  solveTopOrient,
  topCornersSolved,
  turnFrame,
  turnUntil,
  type LblPhase,
  type LblSolution,
} from "./lblSolver";

/**
 * Bộ giải 2×2 theo phương pháp cơ bản (từng layer) cho người mới.
 *
 * 2×2 chỉ có góc, nên bộ giải dùng lại trạng thái 54 sticker của 3×3 (cạnh và tâm giữ nguyên
 * như khối đã giải, không ảnh hưởng đến bước nào). Các bước:
 *
 * 1. Xoay cả khối cho góc DLB về đúng chỗ (chỉ cần khi trạng thái nhập vào đã bị xoay).
 * 2. Layer 1: đưa từng góc vào mặt D bằng sexy move `R U R' U'`.
 * 3. Orient layer cuối: Sune hoặc Anti-Sune đến khi cả mặt U cùng màu.
 * 4. Permute layer cuối: T-perm hoặc Y-perm (hoán đổi hai góc), A-perm (xoay vòng ba góc).
 */

export const TWO_PHASE_NAMES = ["twoRotate", "twoLayer1", "twoOrient", "twoPermute"] as const;

const T_PERM = "R U R' U' R' F R2 U' R' U' R U R' F'";
const Y_PERM = "F R U' R' U' R U R' F' R U R' U' R' F R F'";
const A_PERM = "R' F R' B2 R F' R' B2 R2";

const ROTATIONS = ["x", "x'", "x2", "y", "y'", "y2", "z", "z'", "z2"];

const CORNER_COUNT = 8;
const allCornersSolved = (state: string) =>
  Array.from({ length: CORNER_COUNT }, (_, slot) => slot).every(slot => cornerSolved(state, slot));

/** Góc DLB (ô số 6) đã đúng chỗ chưa; 2×2 không có tâm nên đây là mốc để biết khối có bị xoay không. */
const anchorSolved = (state: string) => cornerSolved(state, 6);

function rotationToAnchor(state: string): string[] {
  if (anchorSolved(state)) return [];
  let frontier: { state: string; path: string[] }[] = [{ state, path: [] }];
  const seen = new Set([state]);
  for (let depth = 1; depth <= 3; depth += 1) {
    const next: typeof frontier = [];
    for (const node of frontier) {
      for (const move of ROTATIONS) {
        const moved = applyFastMoves(node.state, move);
        if (seen.has(moved)) continue;
        seen.add(moved);
        const path = [...node.path, move];
        if (anchorSolved(moved)) return path;
        next.push({ state: moved, path });
      }
    }
    frontier = next;
  }
  throw new LblUnsolvableError();
}

function solveTopPermute(cube: Cube) {
  const algs = [T_PERM, Y_PERM, A_PERM];
  const ops = algs.flatMap(alg => [0, 1, 2, 3].map(frame => ({ turn: "", alg: turnFrame(alg, frame) })));
  applyOps(cube, searchOps(cube.state, ops, state => alignedAfter(state, topCornersSolved), 3));
  const turn = turnUntil(cube.state, topCornersSolved);
  if (turn === null) throw new LblUnsolvableError();
  cube.apply(turn);
}

/**
 * Giải 2×2 từ trạng thái 54 sticker (chỉ góc có ý nghĩa). Mặt D là layer 1.
 * Trả về lời giải chia theo giai đoạn; ném `LblUnsolvableError` nếu góc không hợp lệ.
 */
export function solveTwoByTwoBeginner(facelets: string): LblSolution {
  if (facelets.length !== 54) throw new LblUnsolvableError();
  const rotation = rotationToAnchor(facelets);
  const cube = new Cube(rotation.length ? applyFastMoves(facelets, rotation.join(" ")) : facelets);
  const phases: LblPhase[] = [{ name: "twoRotate", moves: rotation }];
  const stages: ReadonlyArray<[string, (cube: Cube) => void]> = [
    ["twoLayer1", solveCorners],
    ["twoOrient", solveTopOrient],
    ["twoPermute", solveTopPermute],
  ];
  for (const [name, run] of stages) {
    cube.moves = [];
    run(cube);
    phases.push({ name, moves: simplifyMoves(cube.moves) });
  }
  if (!allCornersSolved(cube.state)) throw new LblUnsolvableError();
  const kept = phases.filter(phase => phase.moves.length > 0);
  return { moves: kept.flatMap(phase => phase.moves), phases: kept };
}

// Góc theo thứ tự của kpuzzle cubing (UFR URB UBL ULF DRF DFL DLB DBR) và ô sticker tương ứng trong 54 sticker.
const KPUZZLE_CORNERS = ["UFR", "URB", "UBL", "ULF", "DRF", "DFL", "DLB", "DBR"] as const;
const KPUZZLE_CORNER_SLOTS = [
  [8, 20, 9], [2, 11, 45], [0, 47, 36], [6, 38, 18],
  [29, 15, 26], [27, 24, 44], [33, 42, 53], [35, 51, 17],
] as const;

/** Trạng thái 54 sticker từ orbit CORNERS của kpuzzle 2×2 (cạnh và tâm để như khối đã giải). */
export function cornersToFacelets(corners: { pieces: readonly number[]; orientation: readonly number[] }): string {
  const facelets = SOLVED_FAST_STATE.split("");
  for (let position = 0; position < CORNER_COUNT; position += 1) {
    const name = KPUZZLE_CORNERS[corners.pieces[position]!]!;
    const turn = corners.orientation[position]!;
    const rotated = name.slice(turn) + name.slice(0, turn);
    KPUZZLE_CORNER_SLOTS[position]!.forEach((index, i) => {
      facelets[index] = rotated[i]!;
    });
  }
  return facelets.join("");
}

export { SOLVED_FAST_STATE };
