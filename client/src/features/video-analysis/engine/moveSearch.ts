import { fastMovePermutation, isSolvedAnyOrientation } from "@/lib/fastCube";

const withSuffixes = (letters: string) => [...letters].flatMap(letter => [letter, `${letter}'`, `${letter}2`]);

export const FACE_TURNS: readonly string[] = withSuffixes("UDLRFB");
const ROTATIONS = withSuffixes("xyz");
const WIDE_AND_SLICE = withSuffixes("udlrfbMES");

/** Từ vựng đầy đủ cho một move; thứ tự quan trọng: phần đầu là xoay mặt. Xoay mặt rẻ nhất vì phổ biến nhất. */
export const MOVE_VOCABULARY: readonly string[] = [...FACE_TURNS, ...ROTATIONS, ...WIDE_AND_SLICE];
const FACE_AND_ROTATION_COUNT = FACE_TURNS.length + ROTATIONS.length;
const PERMS = MOVE_VOCABULARY.map(move => fastMovePermutation(move)!);
/** Nghịch đảo của hoán vị: sau move, sticker ở vị trí `i` là sticker từng ở `INVERSES[move][i]`. */
const INVERSES = PERMS.map(perm => {
  const inverse = new Array<number>(54);
  perm.forEach((target, source) => (inverse[target] = source));
  return inverse;
});
const MOVE_COSTS = MOVE_VOCABULARY.map((_, index) => (index < FACE_TURNS.length ? 1 : 1.6));
const FACE_ORDER = "UDLRFB";
const FACE_AXIS: Record<string, number> = { U: 0, D: 0, L: 1, R: 1, F: 2, B: 2 };

/** Move đứng sau `previous` có hợp lệ không: không lặp cùng chữ (R R là R2), và hai mặt đối nhau chỉ nhận một thứ tự (U D chứ không D U). */
function allowedAfter(previous: number, move: number): boolean {
  if (previous < 0) return true;
  const a = MOVE_VOCABULARY[previous][0];
  const b = MOVE_VOCABULARY[move][0];
  if (a === b) return false;
  return !(a in FACE_AXIS && b in FACE_AXIS && FACE_AXIS[a] === FACE_AXIS[b] && FACE_ORDER.indexOf(b) < FACE_ORDER.indexOf(a));
}

/** Điều kiện nhìn thấy từ ảnh: chữ cái của 27 sticker U/R/F, hoặc null nếu bị che/không đáng tin. */
export type Observation = { letters: readonly (string | null)[]; weights?: readonly number[] };

export type SearchStep = { moves: string[]; cost: number; mismatch: number; margin: number };

type Node = { state: Uint8Array; cost: number; parent: Node | null; moves: string[]; mismatch: number };

const LETTERS = "URFDLB";
const toCodes = (state: string) => Uint8Array.from(state, letter => LETTERS.indexOf(letter));
const keyOf = (state: Uint8Array) => String.fromCharCode(...state);

function apply(state: Uint8Array, move: number): Uint8Array {
  const perm = PERMS[move];
  const out = new Uint8Array(54);
  for (let i = 0; i < 54; i += 1) out[perm[i]] = state[i];
  return out;
}

/** Số sticker nhìn thấy lệch quan sát nếu áp `move` lên `state`, tính thẳng bằng tra ngược để khỏi tạo trạng thái mới. */
function mismatchAfter(state: Uint8Array, move: number, observation: Observation, codes: Int8Array): number {
  const inverse = INVERSES[move];
  let sum = 0;
  for (let i = 0; i < 27; i += 1) {
    const code = codes[i];
    if (code >= 0 && state[inverse[i]] !== code) sum += observation.weights?.[i] ?? 1;
  }
  return sum;
}

/** Khối đã giải (mỗi mặt một màu, bất kể hướng). */
function isSolvedCodes(state: Uint8Array): boolean {
  for (let face = 0; face < 6; face += 1)
    for (let i = 1; i < 9; i += 1) if (state[face * 9 + i] !== state[face * 9]) return false;
  return true;
}

const observationCodes = (observation: Observation) => Int8Array.from(observation.letters, letter => (letter ? LETTERS.indexOf(letter) : -1));

export type SearchOptions = {
  beamWidth?: number;
  /** Phạt mỗi move để ưu tiên lời giải ngắn khi hai cách giải thích khớp ngang nhau. */
  moveCost?: number;
  /** Số move tối đa cho mỗi đoạn chuyển động, theo từng đoạn. */
  maxMoves: readonly number[];
  /** Unknown comparison between disjoint observations: retain a zero-move
   * hypothesis alongside actual turns, instead of assuming either. */
  allowStationary?: readonly boolean[];
  /** Phạt nếu trạng thái cuối chưa giải xong. */
  unsolvedPenalty?: number;
  /** Đã có cách giải thích lệch không quá ngưỡng này thì không thử dãy dài hơn. */
  goodEnough?: number;
  /** Mặc định true: bước cuối phải kết thúc ở khối đã giải. Đặt false khi tìm ngược từ trạng thái giải xong về lúc đầu. */
  requireSolved?: boolean;
};

type Candidate = { node: Node; moves: number[]; cost: number; mismatch: number };
type Frontier = { node: Node; state: Uint8Array; moves: number[]; moveSum: number };

/**
 * Beam search qua chuỗi quan sát: từ trạng thái đầu đã biết, mỗi đoạn chuyển động chọn dãy 1..maxMoves move làm trạng thái
 * mới khớp nhất với quan sát kế tiếp (chỉ 27 sticker nhìn thấy, bỏ qua sticker bị che); phần khuất do trạng thái giả định suy ra.
 * Thử dãy ngắn trước và chỉ đi sâu khi chưa có cách giải thích đủ khớp. Trạng thái cuối phải giải xong, ràng buộc cứng giúp sửa
 * các đoạn mơ hồ. Trả về từng bước kèm độ chênh với phương án tốt nhì.
 */
export function searchMoves(startState: string, observations: readonly Observation[], options: SearchOptions): SearchStep[] {
  const width = options.beamWidth ?? 40;
  const moveCost = options.moveCost ?? 0.35;
  const goodEnough = options.goodEnough ?? 0.75;
  const requireSolved = options.requireSolved;
  const root: Node = { state: toCodes(startState), cost: 0, parent: null, moves: [], mismatch: 0 };
  let beam: Node[] = [root];
  const margins: number[] = [];
  observations.forEach((observation, step) => {
    const maxLength = options.maxMoves[step] ?? 2;
    const codes = observationCodes(observation);
    const candidates: Candidate[] = [];
    if (options.allowStationary?.[step]) {
      for (const node of beam) {
        let mismatch = 0;
        for (let i = 0; i < 27; i += 1) {
          if (codes[i] >= 0 && node.state[i] !== codes[i]) mismatch += observation.weights?.[i] ?? 1;
        }
        candidates.push({ node, moves: [], cost: node.cost + mismatch, mismatch });
      }
    }
    let frontier: Frontier[] = beam.map(node => ({ node, state: node.state, moves: [], moveSum: 0 }));
    for (let depth = 1; depth <= maxLength && frontier.length; depth += 1) {
      // Từ move thứ ba trở đi chỉ xét xoay mặt và xoay cả khối để không bùng nổ tổ hợp.
      const limit = depth > 2 ? FACE_AND_ROTATION_COUNT : MOVE_VOCABULARY.length;
      const next: Frontier[] = [];
      let bestMismatch = Infinity;
      for (const entry of frontier) {
        const last = entry.moves.length ? entry.moves[entry.moves.length - 1] : -1;
        for (let move = 0; move < limit; move += 1) {
          if (!allowedAfter(last, move)) continue;
          const mism = mismatchAfter(entry.state, move, observation, codes);
          const moveSum = entry.moveSum + MOVE_COSTS[move];
          candidates.push({ node: entry.node, moves: [...entry.moves, move], cost: entry.node.cost + mism + moveCost * moveSum, mismatch: mism });
          if (mism < bestMismatch) bestMismatch = mism;
          if (depth < maxLength) next.push({ node: entry.node, state: apply(entry.state, move), moves: [...entry.moves, move], moveSum });
        }
      }
      // A stationary fit to disjoint evidence must not suppress the search for
      // actual moves; preserve the existing early-stop condition for turns.
      const overall = candidates.reduce((best, candidate) => candidate.moves.length ? Math.min(best, candidate.mismatch) : best, Infinity);
      // Bước cuối phải kết thúc ở khối đã giải nên luôn xét hết độ sâu; các bước giữa dừng sớm khi đã đủ khớp.
      if (overall <= goodEnough && (requireSolved === false || step < observations.length - 1)) break;
      frontier = next;
    }
    candidates.sort((a, b) => a.cost - b.cost);
    // Bước cuối phải ra khối đã giải: nếu có cách nào giải xong thì chỉ giữ các cách đó (kể cả cách dài hơn, ít khớp ảnh hơn).
    if (requireSolved !== false && step === observations.length - 1) {
      const solvedOnly = candidates.filter(candidate => {
        let state = candidate.node.state;
        for (const move of candidate.moves) state = apply(state, move);
        return isSolvedCodes(state);
      });
      if (solvedOnly.length) candidates.splice(0, candidates.length, ...solvedOnly);
    }
    const kept = new Map<string, Node>();
    const costs: number[] = [];
    for (const candidate of candidates) {
      let state = candidate.node.state;
      for (const move of candidate.moves) state = apply(state, move);
      const key = keyOf(state);
      if (kept.has(key)) continue;
      kept.set(key, { state, cost: candidate.cost, parent: candidate.node, moves: candidate.moves.map(index => MOVE_VOCABULARY[index]), mismatch: candidate.mismatch });
      costs.push(candidate.cost);
      if (kept.size >= width) break;
    }
    margins.push(costs.length > 1 ? costs[1] - costs[0] : 10);
    beam = [...kept.values()];
    if (!beam.length) beam = [root];
  });
  const penalty = requireSolved === false ? 0 : (options.unsolvedPenalty ?? 8);
  const finals = beam.map(node => ({ node, total: node.cost + (isSolvedAnyOrientation(String.fromCharCode(...node.state.map(code => LETTERS.charCodeAt(code)))) ? 0 : penalty) }));
  finals.sort((a, b) => a.total - b.total);
  const winner = finals[0]?.node;
  if (!winner) return [];
  const steps: SearchStep[] = [];
  for (let node: Node | null = winner; node && node.parent; node = node.parent) steps.unshift({ moves: node.moves, cost: node.cost - node.parent.cost, mismatch: node.mismatch, margin: 0 });
  steps.forEach((step, index) => (step.margin = margins[index] ?? 0));
  return steps;
}
