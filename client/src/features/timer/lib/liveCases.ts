import { applyFastMoves, SOLVED_FAST_STATE } from "@/lib/fastCube";
import {
  identifyOll,
  identifyPll,
  isOrientedLastLayer,
  type IdentifiedCase,
  type LastLayerCase,
} from "./solveAnalysis";
import {
  CROSS_FACES,
  isCrossSolved,
  normalizeState,
  solvedPairCount,
  type CrossFace,
} from "./solveMarks";

export type LiveCatalogCase = LastLayerCase & { algorithm: string };
export type LiveCatalog = { oll: readonly LiveCatalogCase[]; pll: readonly LiveCatalogCase[] };

export type LiveSuggestion = {
  family: "oll" | "pll";
  id: string;
  name: string;
  /** Các nước (đã kèm AUF) đưa cube tới hết OLL hoặc hết PLL. */
  moves: string[];
};

export type LiveCaseProgress = {
  face: CrossFace;
  cross: boolean;
  /** Số cặp F2L đã xong (0–4). */
  pairs: number;
  /** Case OLL đang đối mặt: chỉ có khi cross, 4 cặp xong và mặt U chưa cùng màu. */
  oll: IdentifiedCase | null;
  /** Mặt U đã cùng màu (OLL xong, hoặc bỏ qua). */
  oriented: boolean;
  /** Case PLL đang đối mặt: chỉ có khi OLL xong và cube chưa giải. */
  pll: IdentifiedCase | null;
  /** Cube đã giải (có thể còn lệch một AUF). */
  solved: boolean;
  suggestion: LiveSuggestion | null;
};

const AUF = ["", "U", "U2", "U'"] as const;
const quarterMoves = (quarters: number) => (AUF[quarters] ? [AUF[quarters]] : []);
const split = (algorithm: string) => algorithm.trim().split(/\s+/).filter(Boolean);

function solvedUpToAuf(state: string) {
  for (let quarters = 0; quarters < 4; quarters += 1)
    if (applyFastMoves(state, AUF[quarters]) === SOLVED_FAST_STATE)
      return true;
  return false;
}

/** Thử từng công thức (kèm AUF) trên đúng trạng thái này; chỉ gợi ý công thức thật sự hoàn thành bước. */
function suggestOll(state: string, cases: readonly LiveCatalogCase[], preferred: IdentifiedCase | null): LiveSuggestion | null {
  const ordered = preferred ? [...cases].sort((a, b) => Number(b.id === preferred.id) - Number(a.id === preferred.id)) : cases;
  for (const item of ordered)
    for (let quarters = 0; quarters < 4; quarters += 1) {
      const moves = [...quarterMoves(quarters), ...split(item.algorithm)];
      try {
        if (isOrientedLastLayer(applyFastMoves(state, moves.join(" "))))
          return { family: "oll", id: item.id, name: preferred?.id === item.id ? preferred.name : item.name, moves };
      } catch {
        // Công thức dùng ký hiệu không hỗ trợ: bỏ qua.
      }
    }
  return null;
}

function suggestPll(state: string, cases: readonly LiveCatalogCase[], preferred: IdentifiedCase | null): LiveSuggestion | null {
  const ordered = preferred ? [...cases].sort((a, b) => Number(b.id === preferred.id) - Number(a.id === preferred.id)) : cases;
  for (const item of ordered)
    for (let before = 0; before < 4; before += 1) {
      let after: string;
      const sequence = [...quarterMoves(before), ...split(item.algorithm)];
      try {
        after = applyFastMoves(state, sequence.join(" "));
      } catch {
        break;
      }
      for (let finish = 0; finish < 4; finish += 1) {
        const tail = quarterMoves(finish);
        if (applyFastMoves(after, tail.join(" ")) === SOLVED_FAST_STATE)
          return { family: "pll", id: item.id, name: preferred?.id === item.id ? preferred.name : item.name, moves: [...sequence, ...tail] };
      }
    }
  return null;
}

const CENTERS = [4, 13, 22, 31, 40, 49] as const;

/**
 * Xoay cả khối (x, y, z), nước rộng và lát giữa làm tâm đổi chỗ. Đổi nhãn màu theo tâm hiện tại
 * để mọi kiểm tra vị trí vẫn đúng theo cách người dùng đang cầm khối.
 */
function alignToCenters(state: string) {
  const table: Record<string, string> = {};
  for (const index of CENTERS) table[state[index]] = SOLVED_FAST_STATE[index];
  let out = "";
  for (const char of state) out += table[char] ?? char;
  return out;
}

const faceScore = (state: string) => {
  if (!isCrossSolved(state)) return -1;
  return solvedPairCount(state);
};

/**
 * Tiến độ CFOP sau các nước đã nhập: cross, số cặp F2L, case OLL rồi PLL, kèm công thức gợi ý
 * để hoàn thành bước kế tiếp (chỉ khi cross đang ở dưới đáy theo cách cầm hiện tại). `startState` là khối sau scramble, đúng thế cầm
 * mà lời giải được viết (cùng trạng thái dùng để kiểm khi lưu).
 */
export function liveCaseProgress(
  startState: string,
  moves: readonly string[],
  catalog: LiveCatalog | null
): LiveCaseProgress | null {
  let state: string;
  try {
    state = applyFastMoves(startState, moves.join(" "));
  } catch {
    return null;
  }
  if (state.length !== 54) return null;
  state = alignToCenters(state);

  let face: CrossFace = "D";
  let best = -1;
  for (const candidate of CROSS_FACES) {
    const score = faceScore(normalizeState(state, candidate));
    if (score > best) {
      best = score;
      face = candidate;
    }
  }
  const normalized = normalizeState(state, face);
  const cross = isCrossSolved(normalized);
  const pairs = cross ? Math.min(solvedPairCount(normalized), 4) : 0;
  const solved = solvedUpToAuf(normalized);
  const oriented = cross && pairs === 4 && isOrientedLastLayer(normalized);

  let oll: IdentifiedCase | null = null;
  let pll: IdentifiedCase | null = null;
  let suggestion: LiveSuggestion | null = null;

  if (catalog && cross && pairs === 4) {
    if (!oriented) {
      const found = identifyOll(normalized, catalog.oll);
      oll = found && found !== "skip" ? found : null;
      if (face === "D") suggestion = suggestOll(normalized, catalog.oll, oll);
    } else if (!solved) {
      const found = identifyPll(normalized, catalog.pll);
      pll = found && found !== "skip" ? found : null;
      if (face === "D") suggestion = suggestPll(normalized, catalog.pll, pll);
    }
  }
  return { face, cross, pairs, oll, oriented, pll, solved, suggestion };
}
