import {
  applyFastMoves,
  FAST_MOVE_NAMES,
  invertAlgorithm,
  parseFastMoves,
  SOLVED_FAST_STATE,
} from "./fastCube";
import type { CrossColor, SolverResult } from "./solverRuntime";

const WCA_SCRAMBLE_FRAME = "z2";

export const CROSS_TO_D_ROTATION: Record<CrossColor, string> = {
  U: "z2",
  R: "z",
  F: "x'",
  D: "",
  L: "z'",
  B: "x",
};

export function studioScrambleAlg(scramble: string): string {
  const moves = scramble.trim();
  return moves ? `${WCA_SCRAMBLE_FRAME} ${moves} ${WCA_SCRAMBLE_FRAME}` : "";
}

export function scrambledState(scramble: string): string {
  return applyFastMoves(SOLVED_FAST_STATE, studioScrambleAlg(scramble));
}

export function orientForCross(state: string, crossColor: CrossColor): string {
  const rotation = CROSS_TO_D_ROTATION[crossColor];
  return rotation ? applyFastMoves(state, rotation) : state;
}

export function previewSetupAlg(
  scramble: string,
  crossColor: CrossColor
): string {
  return [studioScrambleAlg(scramble), CROSS_TO_D_ROTATION[crossColor]]
    .filter(Boolean)
    .join(" ");
}

const WCA_TO_STUDIO_LETTER: Record<string, string> = {
  U: "D",
  D: "U",
  R: "L",
  L: "R",
  F: "F",
  B: "B",
};
export function wcaLettersToStudio(state: string): string {
  return state.replace(/[URFDLB]/g, letter => WCA_TO_STUDIO_LETTER[letter]);
}

const LABELED_STATE = Array.from({ length: 54 }, (_, index) =>
  String.fromCharCode(0x4e00 + index)
).join("");
const effect = (alg: string) => applyFastMoves(LABELED_STATE, alg);

const ROTATION_CANDIDATES = (() => {
  const single = ["x", "x'", "x2", "y", "y'", "y2", "z", "z'", "z2"];
  return ["", ...single, ...single.flatMap(a => single.map(b => `${a} ${b}`))];
})();

export function rotationBetween(from: string, to: string): string {
  const target = effect(to);
  const found = ROTATION_CANDIDATES.find(
    candidate => effect(`${from} ${candidate}`) === target
  );
  if (found === undefined)
    throw new Error(`No rotation from "${from}" to "${to}"`);
  return found;
}

export function solutionSetupRotation(
  crossColor: CrossColor,
  from: "scramble" | "state"
): string {
  return rotationBetween(
    from === "scramble" ? WCA_SCRAMBLE_FRAME : "",
    CROSS_TO_D_ROTATION[crossColor]
  );
}

const heldMoveCache = new Map<string, Map<string, string>>();

export function heldMove(move: string, crossColor: CrossColor): string {
  const rotation = CROSS_TO_D_ROTATION[crossColor];
  if (!rotation) return move;
  let table = heldMoveCache.get(crossColor);
  if (!table) {
    table = new Map();
    heldMoveCache.set(crossColor, table);
  }
  const cached = table.get(move);
  if (cached !== undefined) return cached;
  const [normalized] = parseFastMoves(move);
  const target = effect(normalized);
  const inverse = invertAlgorithm(rotation);
  const match = FAST_MOVE_NAMES.find(
    candidate => effect(`${rotation} ${candidate} ${inverse}`) === target
  );
  const written =
    match === undefined
      ? move
      : /^[URFDLB]w/.test(move) && /^[urfdlb]/.test(match)
        ? match[0].toUpperCase() + "w" + match.slice(1)
        : match;
  table.set(move, written);
  return written;
}

export function heldAlgorithm(alg: string, crossColor: CrossColor): string {
  return alg
    .split(/\s+/)
    .filter(Boolean)
    .map(move => heldMove(move, crossColor))
    .join(" ");
}

export function heldNotationResult(
  result: SolverResult,
  crossColor: CrossColor
): SolverResult {
  if (!CROSS_TO_D_ROTATION[crossColor]) return result;
  return {
    ...result,
    algorithm: heldAlgorithm(result.algorithm, crossColor),
    phases: result.phases.map(phase => ({
      ...phase,
      algorithm: heldAlgorithm(phase.algorithm, crossColor),
      moves: phase.moves.map(move => heldMove(move, crossColor)),
    })),
    trace: result.trace.map(step => ({
      ...step,
      move: heldMove(step.move, crossColor),
    })),
  };
}

const conjugationCache = new Map<string, string | null>();

/**
 * Đổi lời giải viết ở khung WCA (scramble gốc, mặt U ở trên) sang khung của khối 3D trong app:
 * 3D dựng scramble dưới dạng `z2 scramble z2` rồi xoay theo màu cross của người dùng, nên mỗi nước
 * phải đổi sang mặt tương ứng (vd U thành D, x thành x'). Trả về null nếu có nước không đổi được.
 */
export function wcaSolutionToStudio(solution: string, crossColor: CrossColor): string | null {
  const rotation = CROSS_TO_D_ROTATION[crossColor];
  // Khối 3D đang ở trạng thái `z2 S z2 R` (R là xoay theo màu cross). Với R rỗng cần sol' = z2·sol·z2:
  // lấy liên hợp từng nước theo z2 và bỏ xoay cuối (chỉ đổi hướng cả khối). Với R khác rỗng, mở đầu
  // bằng R' để về lại trạng thái R rỗng rồi dùng đúng lời giải đó.
  // Liên hợp theo z2 đẩy cross của người giải từ mặt D lên mặt U, nên mở đầu thêm x2 và liên hợp thêm
  // theo x2: cùng các mảnh được xoay nhưng cross nằm ở mặt D như người giải thật sự làm.
  const flip = "x2";
  const frame = [invertAlgorithm(flip), WCA_SCRAMBLE_FRAME].join(" ");
  const frameInverse = invertAlgorithm(frame);
  const out: string[] = [...(rotation ? parseFastMoves(invertAlgorithm(rotation)) : []), flip];
  for (const raw of parseFastMoves(solution)) {
    const move = raw.replace(/2'$/, "2");
    const key = `${frame}|${move}`;
    let mapped = conjugationCache.get(key);
    if (mapped === undefined) {
      try {
        const target = effect(`${frame} ${move} ${frameInverse}`);
        mapped = FAST_MOVE_NAMES.find(name => effect(name) === target) ?? null;
      } catch {
        mapped = null;
      }
      conjugationCache.set(key, mapped);
    }
    if (mapped === null) return null;
    out.push(mapped);
  }
  return out.join(" ");
}
