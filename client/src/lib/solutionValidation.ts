import {
  applyTokens,
  isSquareOneSolved,
  parseSquareOneAlg,
  SQ1_SOLVED,
  turnLayers,
  SquareOneStateError,
} from "./squareOneModel";
import { timerPreviewPuzzleId, type TimerEventId } from "./timerEvents";
import { supportsSolutionInput, tokenizeSolution } from "./solutionNotation";

export type SolutionValidation =
  | { ok: true; normalized: string; moves: number }
  | { ok: false; error: "unsupported" | "unfinished"; normalized: string; moves: number };

type CubingModules = {
  Alg: typeof import("cubing/alg").Alg;
  KTransformation: typeof import("cubing/kpuzzle").KTransformation;
  puzzles: typeof import("cubing/puzzles").puzzles;
};

let modules: Promise<CubingModules> | null = null;
function loadCubing(): Promise<CubingModules> {
  modules ??= Promise.all([import("cubing/alg"), import("cubing/kpuzzle"), import("cubing/puzzles")]).then(
    ([alg, kpuzzle, puzzles]) => ({
      Alg: alg.Alg,
      KTransformation: kpuzzle.KTransformation,
      puzzles: puzzles.puzzles,
    })
  );
  return modules;
}

type KPuzzle = Awaited<ReturnType<CubingModules["puzzles"][string]["kpuzzle"]>>;
type KPattern = ReturnType<KPuzzle["defaultPattern"]>;

// Orbit cần bỏ qua khi so với trạng thái đã giải (Clock: chốt và vạch giờ không tính).
const IGNORED_ORBITS: Record<string, readonly string[]> = { clock: ["FRAME", "HOUR_MARKS"] };

const patternKey = (pattern: KPattern, ignored: readonly string[]) =>
  JSON.stringify(
    Object.entries(pattern.patternData)
      .filter(([orbit]) => !ignored.includes(orbit))
      .map(([orbit, data]) => [orbit, data.pieces, data.orientation])
  );

const solvedKeys = new Map<string, Promise<Set<string>>>();

/** Mọi hướng xoay cả khối của trạng thái đã giải (tâm lệch hướng vẫn tính là giải xong). */
function solvedOrientationKeys(puzzleId: string, kpuzzle: KPuzzle, KTransformation: CubingModules["KTransformation"]) {
  let cached = solvedKeys.get(puzzleId);
  if (!cached) {
    cached = (async () => {
      const ignored = IGNORED_ORBITS[puzzleId] ?? [];
      // Nước xoay cả khối (tên kết thúc bằng "v", hoặc x y z) lấy thẳng từ định nghĩa kpuzzle vì
      // trình phân tích alg không nhận một số tên như "rv" của Pyraminx.
      const rotations = Object.entries(kpuzzle.definition.moves ?? {})
        .filter(([move]) => /v$/.test(move) || /^(x|y|z|y2)$/.test(move))
        .map(([, data]) => new KTransformation(kpuzzle, data));
      const start = kpuzzle.defaultPattern();
      const seen = new Set<string>([patternKey(start, ignored)]);
      const queue: KPattern[] = [start];
      while (queue.length && seen.size < 400) {
        const current = queue.shift()!;
        for (const rotation of rotations) {
          const next = current.applyTransformation(rotation);
          const key = patternKey(next, ignored);
          if (seen.has(key)) continue;
          seen.add(key);
          queue.push(next);
        }
      }
      return seen;
    })();
    solvedKeys.set(puzzleId, cached);
  }
  return cached;
}

function squareOneSolved(scramble: string, solution: string) {
  const scrambleTokens = parseSquareOneAlg(scramble);
  const solutionTokens = parseSquareOneAlg(solution);
  const slices = [...scrambleTokens, ...solutionTokens].filter(token => token.slice).length;
  const state = applyTokens(SQ1_SOLVED, [...scrambleTokens, ...solutionTokens]);
  // Hai lớp được phép lệch một góc quay (AUF); chỉ cần xếp đúng thứ tự mảnh.
  for (let top = 0; top < 12; top += 1)
    for (let bottom = 0; bottom < 12; bottom += 1)
      if (isSquareOneSolved(turnLayers(state, top, bottom), slices % 2 === 1)) return true;
  return false;
}

/**
 * Kiểm tra solution của một event bằng ký hiệu và trạng thái của chính khối đó.
 * Chuỗi rỗng là hợp lệ (không lưu solution). Dùng cho mọi event trừ 3×3, vốn có bộ kiểm tra nhanh riêng.
 */
export async function validateSolutionForEvent(
  eventId: TimerEventId,
  scramble: string,
  solution: string
): Promise<SolutionValidation> {
  const tokens = tokenizeSolution(eventId, solution);
  const normalized = tokens.join(" ");
  if (!tokens.length) return { ok: true, normalized: "", moves: 0 };
  const fail = (error: "unsupported" | "unfinished"): SolutionValidation => ({ ok: false, error, normalized, moves: tokens.length });
  if (!supportsSolutionInput(eventId)) return fail("unsupported");

  const puzzleId = timerPreviewPuzzleId(eventId);
  if (!puzzleId) return fail("unsupported");

  if (puzzleId === "square1") {
    try {
      return squareOneSolved(scramble, normalized) ? { ok: true, normalized, moves: tokens.length } : fail("unfinished");
    } catch (error) {
      return fail(error instanceof SquareOneStateError ? "unsupported" : "unsupported");
    }
  }

  try {
    const { Alg, KTransformation, puzzles } = await loadCubing();
    const kpuzzle = await puzzles[puzzleId].kpuzzle();
    const alg = new Alg(normalized);
    const pattern = kpuzzle.defaultPattern().applyAlg(new Alg(scramble)).applyAlg(alg);
    const keys = await solvedOrientationKeys(puzzleId, kpuzzle, KTransformation);
    return keys.has(patternKey(pattern, IGNORED_ORBITS[puzzleId] ?? []))
      ? { ok: true, normalized, moves: tokens.length }
      : fail("unfinished");
  } catch {
    // Ký hiệu không thuộc khối này (cubing không nhận nước đó).
    return fail("unsupported");
  }
}
