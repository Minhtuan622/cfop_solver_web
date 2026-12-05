import { applyFastMoves, parseFastMoves, SOLVED_FAST_STATE } from "@/lib/fastCube";

type Component = { base: string; sign: 1 | -1 };

/**
 * Mỗi move bằng một tổ hợp các nước xoay mặt và một nước xoay cả khối quanh cùng trục, ví dụ
 * `r = x L`, `M = x' R L'`, `u = y D`. Nhờ vậy mọi chuỗi có slice, wide hay xoay cả khối đều viết lại được
 * thành chuỗi chỉ gồm nước xoay mặt với tâm cố định, cùng một khối sau khi giải (đến một phép xoay cả khối).
 */
const COMPONENTS: Record<string, readonly Component[]> = {
  U: [{ base: "U", sign: 1 }],
  D: [{ base: "D", sign: 1 }],
  R: [{ base: "R", sign: 1 }],
  L: [{ base: "L", sign: 1 }],
  F: [{ base: "F", sign: 1 }],
  B: [{ base: "B", sign: 1 }],
  x: [{ base: "x", sign: 1 }],
  y: [{ base: "y", sign: 1 }],
  z: [{ base: "z", sign: 1 }],
  r: [{ base: "x", sign: 1 }, { base: "L", sign: 1 }],
  l: [{ base: "x", sign: -1 }, { base: "R", sign: 1 }],
  u: [{ base: "y", sign: 1 }, { base: "D", sign: 1 }],
  d: [{ base: "y", sign: -1 }, { base: "U", sign: 1 }],
  f: [{ base: "z", sign: 1 }, { base: "B", sign: 1 }],
  b: [{ base: "z", sign: -1 }, { base: "F", sign: 1 }],
  M: [{ base: "x", sign: -1 }, { base: "R", sign: 1 }, { base: "L", sign: -1 }],
  E: [{ base: "y", sign: -1 }, { base: "U", sign: 1 }, { base: "D", sign: -1 }],
  S: [{ base: "z", sign: 1 }, { base: "F", sign: -1 }, { base: "B", sign: 1 }],
};

const CENTER_INDEX: Record<string, number> = { U: 4, R: 13, F: 22, D: 31, L: 40, B: 49 };
const ROTATIONS = new Set(["x", "y", "z"]);

function quartersOf(move: string): number {
  return move.endsWith("2") ? 2 : move.endsWith("'") ? 3 : 1;
}

function token(base: string, quarters: number): string | null {
  const turns = ((quarters % 4) + 4) % 4;
  return turns === 0 ? null : turns === 2 ? `${base}2` : turns === 3 ? `${base}'` : base;
}

export type CenterFixedMove = { move: string; source: number };

/**
 * Viết lại chuỗi move (tính từ hướng cầm sau `inspection`) thành chuỗi nước xoay mặt theo tâm cố định của hướng WCA
 * (trắng trên, xanh lá trước), như một smart cube báo. `source` là chỉ số move gốc sinh ra từng nước, để giữ thời điểm.
 * Trả `null` nếu có move không đọc được.
 */
export function toCenterFixedMoves(inspection: string, moves: readonly string[]): CenterFixedMove[] | null {
  let orientation = SOLVED_FAST_STATE;
  try {
    orientation = applyFastMoves(orientation, inspection);
  } catch {
    return null;
  }
  const result: CenterFixedMove[] = [];
  for (let source = 0; source < moves.length; source += 1) {
    const [move] = parseFastMoves(moves[source]);
    const components = move ? COMPONENTS[move[0]] : undefined;
    if (!components) return null;
    const quarters = quartersOf(move);
    for (const { base, sign } of components) {
      const written = token(base, sign * quarters);
      if (!written) continue;
      if (ROTATIONS.has(base)) orientation = applyFastMoves(orientation, written);
      else {
        const face = orientation[CENTER_INDEX[base]];
        result.push({ move: face + written.slice(1), source });
      }
    }
  }
  return result;
}
