import { SOLVED_FAST_STATE } from "@/lib/fastCube";
import { nxnMovePerm, nxnSolvedState, nxnStickerAt, parseNxnMoves } from "@/lib/nxnCube";
import { CENTER_MACRO_SOURCE } from "./fourByFourCenterMacros";
import { EDGE_MACRO_SOURCE } from "./fourByFourEdgeMacros";
import { CORNERS, EDGES, faceOf, solveBeginner, type LblPhase } from "./lblSolver";

/**
 * Bộ giải 4×4 theo phương pháp Reduction cho người mới, tự viết trên mô hình nhãn dán `nxnCube`
 * (96 nhãn dán, thứ tự mặt U R F D L B):
 *
 * 1. Center: ghép đủ 4 mảnh mỗi màu ở sáu tâm.
 * 2. Ghép cạnh: ghép hai wing của mỗi cạnh thành một cạnh như 3×3.
 * 3. Parity (nếu có): OLL parity (một cạnh bị lật) và PLL parity (hai cạnh đổi chỗ).
 * 4. Giải như 3×3 bằng bộ giải layer-by-layer (`solveBeginner`).
 *
 * Mọi bước chỉ dùng nước R, U, F và các lớp ở phía đó (Rw, Uw, Fw, 2R, 2U, 2F) nên góc DLB đứng yên
 * và đóng vai trò mốc: khối được xoay cả khối (x, y, z) trước để góc DLB về đúng chỗ, và các tâm
 * được ghép theo màu mặt của mốc đó. (Riêng macro parity dùng thêm Lw... nhưng kết quả cuối không
 * đổi góc.)
 *
 * Center và cạnh được ghép bằng các macro dạng "chuẩn bị T, commutator, hoàn nguyên T⁻¹": một
 * commutator gốc chỉ đổi chỗ vài mảnh, bọc bởi chuỗi chuẩn bị T thì đổi chỗ các mảnh khác. Mỗi bước
 * chọn tham lam macro làm tăng nhiều nhất số mảnh đúng.
 */

export const N = 4;
export const SIZE = 96;
export const FACE_LETTERS = "URFDLB";

export class FourByFourScrambleError extends Error {
  constructor(message = "Scramble 4×4 không hợp lệ.") {
    super(message);
    this.name = "FourByFourScrambleError";
  }
}

export class FourByFourUnsolvableError extends Error {
  constructor(message = "Không giải được trạng thái 4×4 này.") {
    super(message);
    this.name = "FourByFourUnsolvableError";
  }
}

export const FOUR_PHASE_NAMES = ["redRotate", "redCenters", "redEdges", "redParity"] as const;

export type FourByFourSolution = { moves: string[]; phases: LblPhase[] };

// --- Hình học: nhãn dán → khối con -------------------------------------------------------------

export const faceIndexOf = (sticker: number) => Math.floor(sticker / 16);

export const CENTER_STICKERS: number[] = [];
const CENTER_INDEX = new Int16Array(SIZE).fill(-1);
const CORNER_CUBIES: Map<string, number[]> = new Map();
export const WING_PARTNER = new Int16Array(SIZE).fill(-1);
const WING_STICKERS: number[] = [];
export type Wing = { byFace: Map<number, number> };
const WING_SLOTS: Map<string, Wing[]> = new Map();

(function buildGeometry() {
  const groups = new Map<string, number[]>();
  for (let sticker = 0; sticker < SIZE; sticker += 1) {
    const key = nxnStickerAt(N, sticker).position.join(",");
    const list = groups.get(key) ?? [];
    list.push(sticker);
    groups.set(key, list);
  }
  for (const stickers of groups.values()) {
    if (stickers.length === 1) {
      CENTER_INDEX[stickers[0]!] = CENTER_STICKERS.length;
      CENTER_STICKERS.push(stickers[0]!);
    } else if (stickers.length === 3) {
      CORNER_CUBIES.set(stickers.map(faceIndexOf).sort().join(""), stickers);
    } else {
      const faces = stickers.map(faceIndexOf);
      WING_PARTNER[stickers[0]!] = stickers[1]!;
      WING_PARTNER[stickers[1]!] = stickers[0]!;
      WING_STICKERS.push(stickers[0]!, stickers[1]!);
      const key = [...faces].sort().join("");
      const wing: Wing = { byFace: new Map(stickers.map(sticker => [faceIndexOf(sticker), sticker])) };
      WING_SLOTS.set(key, [...(WING_SLOTS.get(key) ?? []), wing]);
    }
  }
})();

const ANCHOR = CORNER_CUBIES.get([3, 4, 5].join(""))!; // góc DLB
const anchorSticker = (face: number) => ANCHOR.find(sticker => faceIndexOf(sticker) === face)!;
const ANCHOR_D = anchorSticker(3);
const ANCHOR_L = anchorSticker(4);
const ANCHOR_B = anchorSticker(5);

export const SLOT_LIST = [...WING_SLOTS.values()].map(wings => {
  const [a, b] = wings as [Wing, Wing];
  const faces = [...a.byFace.keys()] as [number, number];
  return { faces, a, b };
});

// --- Trạng thái dạng mảng và hoán vị ---------------------------------------------------------------

export type State = Uint8Array;

export const toState = (text: string): State => Uint8Array.from(text, letter => FACE_LETTERS.indexOf(letter));
export const fromState = (state: State) => Array.from(state, code => FACE_LETTERS[code]).join("");

const permCache = new Map<string, Uint8Array>();
function permOf(token: string): Uint8Array {
  let perm = permCache.get(token);
  if (!perm) {
    const found = nxnMovePerm(N, token);
    if (!found) throw new FourByFourScrambleError(`Nước đi không hợp lệ: ${token}`);
    perm = Uint8Array.from(found);
    permCache.set(token, perm);
  }
  return perm;
}

export function applyPerm(state: State, perm: Uint8Array): State {
  const out = new Uint8Array(SIZE);
  for (let i = 0; i < SIZE; i += 1) out[perm[i]!] = state[i]!;
  return out;
}

export function applyTokens(state: State, tokens: readonly string[]): State {
  let current = state;
  for (const token of tokens) current = applyPerm(current, permOf(token));
  return current;
}

const invertToken = (token: string) =>
  token.endsWith("'") ? token.slice(0, -1) : token.endsWith("2") ? token : `${token}'`;
export const invertTokens = (tokens: readonly string[]) => [...tokens].reverse().map(invertToken);

function composeTokens(tokens: readonly string[]): Uint8Array {
  let total = Uint8Array.from({ length: SIZE }, (_, i) => i);
  for (const token of tokens) {
    const perm = permOf(token);
    total = total.map(destination => perm[destination]!);
  }
  return total;
}

function inverseOf(perm: Uint8Array): Uint8Array {
  const inverse = new Uint8Array(SIZE);
  for (let i = 0; i < SIZE; i += 1) inverse[perm[i]!] = i;
  return inverse;
}

/** Gộp các nước liên tiếp cùng lớp (R R → R2, R R' → bỏ). Hiểu cả Rw, 2R. */
export function simplifyTokens(tokens: readonly string[]): string[] {
  const out: { base: string; turns: number }[] = [];
  for (const token of tokens) {
    const match = /^(.*?)(2|')?$/.exec(token)!;
    const base = match[1]!;
    const turns = match[2] === "'" ? 3 : match[2] === "2" ? 2 : 1;
    const last = out[out.length - 1];
    if (last && last.base === base) {
      last.turns = (last.turns + turns) % 4;
      if (last.turns === 0) out.pop();
    } else out.push({ base, turns });
  }
  return out.map(({ base, turns }) => (turns === 1 ? base : turns === 2 ? `${base}2` : `${base}'`));
}

export const isIdentity = (perm: Uint8Array) => perm.every((value, index) => value === index);

/** Macro không đổi tâm: mỗi nhãn dán tâm chỉ chuyển sang một ô tâm của chính mặt đó. */
export const keepsCenters = (perm: Uint8Array) =>
  CENTER_STICKERS.every(sticker => {
    const target = perm[sticker]!;
    return faceIndexOf(target) === faceIndexOf(sticker) && CENTER_INDEX[target]! >= 0;
  });
const keepsAnchor = (perm: Uint8Array) => ANCHOR.every(sticker => perm[sticker] === sticker);

// --- Bộ nước đi ---------------------------------------------------------------------------------

const SIDES = ["R", "U", "F"] as const;
const SUFFIXES = ["", "'", "2"] as const;
const FACE_TURNS = SIDES.flatMap(side => SUFFIXES.map(suffix => `${side}${suffix}`));
// Lớp trong 2X và 3X (3R = 2L...) không chạm góc nào; Xw là hai lớp ngoài cùng phía X.
const SLICE_TURNS = SIDES.flatMap(side =>
  SUFFIXES.flatMap(suffix => [`2${side}${suffix}`, `3${side}${suffix}`, `${side}w${suffix}`])
);
const SETUP_MOVES = [...FACE_TURNS, ...SLICE_TURNS];

const sideOf = (token: string) => token.replace(/[^URF]/g, "")[0]!;

/** Chuỗi 1–2 nước xoay mặt (không lặp mặt liên tiếp). */
const FACE_SEQUENCES: string[][] = [
  ...FACE_TURNS.map(turn => [turn]),
  ...FACE_TURNS.flatMap(first =>
    FACE_TURNS.filter(second => sideOf(second) !== sideOf(first)).map(second => [first, second])
  ),
];

// --- Bước 1: center -------------------------------------------------------------------------------

const CENTER_COUNT = CENTER_STICKERS.length;
export const CENTER_TARGET = Uint8Array.from(CENTER_STICKERS, sticker => faceIndexOf(sticker));

const centerMap = (perm: Uint8Array) => Uint8Array.from(CENTER_STICKERS, sticker => CENTER_INDEX[perm[sticker]!]!);

/**
 * Macro gốc là một 3-cycle tâm thuần tuý. Gói bởi chuỗi chuẩn bị T (T, macro, T⁻¹) thì vẫn là một
 * 3-cycle tâm, ở vị trí khác. Với mỗi macro gốc, một lần BFS trên ba vị trí tâm cho biết chuỗi T ngắn
 * nhất tới từng bộ ba, nên mọi bộ ba tâm đều đạt được.
 */
export type CenterCycle = {
  tokens: string[];
  /** Ba tâm (chỉ số 0..23) theo vòng a → b → c → a. */
  cycle: [number, number, number];
  parent: Map<number, number>;
  via: Map<number, number>;
};

const CENTER_TRIPLE = CENTER_COUNT * CENTER_COUNT;
const centerTripleKey = (a: number, b: number, c: number) => (a * CENTER_COUNT + b) * CENTER_COUNT + c;

function buildCenterCycle(source: string): CenterCycle | null {
  const tokens = source.split(" ");
  const map = centerMap(composeTokens(tokens));
  const moved = Array.from(map, (value, index) => (value === index ? -1 : index)).filter(index => index >= 0);
  if (moved.length !== 3) return null;
  const a = moved[0]!;
  const b = map[a]!;
  const c = map[b]!;
  if (map[c] !== a) return null;
  const parent = new Map<number, number>([[centerTripleKey(a, b, c), -1]]);
  const via = new Map<number, number>();
  const moveInverse = SETUP_MOVES.map(move => centerMap(inverseOf(permOf(move))));
  let frontier: [number, number, number][] = [[a, b, c]];
  while (frontier.length) {
    const next: [number, number, number][] = [];
    for (const [x, y, z] of frontier) {
      const from = centerTripleKey(x, y, z);
      for (let index = 0; index < SETUP_MOVES.length; index += 1) {
        const inverse = moveInverse[index]!;
        const key = centerTripleKey(inverse[x]!, inverse[y]!, inverse[z]!);
        if (parent.has(key)) continue;
        parent.set(key, from);
        via.set(key, index);
        next.push([inverse[x]!, inverse[y]!, inverse[z]!]);
      }
    }
    frontier = next;
  }
  return { tokens, cycle: [a, b, c], parent, via };
}

let centerCycles: CenterCycle[] | null = null;
function getCenterCycles(): CenterCycle[] {
  if (centerCycles) return centerCycles;
  const chosen: CenterCycle[] = [];
  const seen = new Set<string>();
  for (const source of CENTER_MACRO_SOURCE) {
    const cycle = buildCenterCycle(source);
    if (!cycle) continue;
    const key = cycle.cycle.join(",");
    if (seen.has(key)) continue;
    seen.add(key);
    chosen.push(cycle);
    if (chosen.length >= 4) break;
  }
  centerCycles = chosen;
  return chosen;
}

/**
 * Chỉ các macro đổi chỗ đúng ba tâm và không chạm cạnh hay góc. Bọc bởi chuỗi chuẩn bị T thì vẫn chỉ đổi ba
 * tâm, nên dùng được khi cạnh chữ thập đã đặt xong (Yau, Hoya).
 */
let pureCenterCycles: CenterCycle[] | null = null;
export function getPureCenterCycles(): CenterCycle[] {
  if (pureCenterCycles) return pureCenterCycles;
  const chosen: CenterCycle[] = [];
  const seen = new Set<string>();
  for (const source of CENTER_MACRO_SOURCE) {
    const perm = composeTokens(source.split(" "));
    const onlyCenters = perm.every((target, sticker) => target === sticker || CENTER_INDEX[sticker]! >= 0);
    if (!onlyCenters) continue;
    const cycle = buildCenterCycle(source);
    if (!cycle) continue;
    const key = cycle.cycle.join(",");
    if (seen.has(key)) continue;
    seen.add(key);
    chosen.push(cycle);
    if (chosen.length >= 4) break;
  }
  pureCenterCycles = chosen;
  return chosen;
}

function centerSetup(cycle: CenterCycle, key: number): string[] {
  const tokens: string[] = [];
  for (let at = key; cycle.parent.get(at) !== -1; at = cycle.parent.get(at)!) tokens.push(SETUP_MOVES[cycle.via.get(at)!]!);
  return tokens;
}

/** Thứ tự ghép tâm: hai mặt đối diện trước, rồi lần lượt các mặt còn lại (chỉ số mặt U R F D L B). */
export const CENTER_STAGES = [3, 0, 2, 5, 1, 4];

export type CenterOptions = {
  /** Thứ tự các mặt cần ghép tâm (mặc định cả sáu mặt). */
  stages?: readonly number[];
  /** Các mặt đã ghép xong từ trước: giữ nguyên, không được phá. */
  solved?: readonly number[];
  /** Bộ macro dùng để ghép (mặc định mọi macro tâm). */
  cycles?: CenterCycle[];
};

export function solveCenters(state: State, moves: string[], options: CenterOptions = {}): State {
  const cycles = options.cycles ?? getCenterCycles();
  if (!cycles.length) throw new FourByFourUnsolvableError();
  const colors = new Uint8Array(CENTER_COUNT);
  const weight = new Int32Array(CENTER_COUNT);
  let current = state;
  const solvedFaces: number[] = [...(options.solved ?? [])];
  for (const face of options.stages ?? CENTER_STAGES) {
    for (let step = 0; step < 40; step += 1) {
      let faceCorrect = 0;
      for (let i = 0; i < CENTER_COUNT; i += 1) {
        colors[i] = current[CENTER_STICKERS[i]!]!;
        const target = CENTER_TARGET[i]!;
        weight[i] = solvedFaces.includes(target) ? 1000 : target === face ? 1 : 0;
        if (target === face && colors[i] === target) faceCorrect += 1;
      }
      if (faceCorrect === 4) break;
      let best: { cycle: CenterCycle; key: number; gain: number; cost: number } | null = null;
      for (const cycle of cycles) {
        for (const key of cycle.parent.keys()) {
          const z = key % CENTER_COUNT;
          const y = Math.floor(key / CENTER_COUNT) % CENTER_COUNT;
          const x = Math.floor(key / CENTER_TRIPLE);
          // Nội dung ô x chuyển sang y, y sang z, z sang x.
          const gain =
            (colors[x] === CENTER_TARGET[y] ? weight[y]! : 0) - (colors[y] === CENTER_TARGET[y] ? weight[y]! : 0) +
            (colors[y] === CENTER_TARGET[z] ? weight[z]! : 0) - (colors[z] === CENTER_TARGET[z] ? weight[z]! : 0) +
            (colors[z] === CENTER_TARGET[x] ? weight[x]! : 0) - (colors[x] === CENTER_TARGET[x] ? weight[x]! : 0);
          if (gain <= 0) continue;
          let cost = 0;
          for (let at = key; cycle.parent.get(at) !== -1; at = cycle.parent.get(at)!) cost += 1;
          if (!best || gain > best.gain || (gain === best.gain && cost < best.cost)) best = { cycle, key, gain, cost };
        }
      }
      if (!best) throw new FourByFourUnsolvableError();
      const setup = centerSetup(best.cycle, best.key);
      const tokens = simplifyTokens([...setup, ...best.cycle.tokens, ...invertTokens(setup)]);
      current = applyTokens(current, tokens);
      moves.push(...tokens);
    }
    solvedFaces.push(face);
  }
  for (let i = 0; i < CENTER_COUNT; i += 1) {
    if (solvedFaces.includes(CENTER_TARGET[i]!) && current[CENTER_STICKERS[i]!] !== CENTER_TARGET[i])
      throw new FourByFourUnsolvableError();
  }
  return current;
}

// --- Bước 2: ghép cạnh ----------------------------------------------------------------------------

// OLL parity (lật một cạnh) và PLL parity (đổi chỗ hai cạnh); cả hai giữ tâm, cạnh đã ghép và góc.
export const OLL_PARITY = "Rw U2 x Rw U2 Rw U2 Rw' U2 Lw U2 Rw' U2 Rw U2 Rw' U2 Rw'".split(" ");
export const PLL_PARITY = "R2 U2 2R2 U2 2R2 Uw2 2R2 2U2".split(" ");
export const PARITY_ALGS = { oll: OLL_PARITY.join(" "), pll: PLL_PARITY.join(" ") } as const;

const SLOT_STICKERS = new Int16Array(
  SLOT_LIST.flatMap(({ faces, a, b }) => [
    a.byFace.get(faces[0])!,
    b.byFace.get(faces[0])!,
    a.byFace.get(faces[1])!,
    b.byFace.get(faces[1])!,
  ])
);

export function pairCount(state: State): number {
  let count = 0;
  for (let slot = 0; slot < SLOT_STICKERS.length; slot += 4) {
    if (
      state[SLOT_STICKERS[slot]!] === state[SLOT_STICKERS[slot + 1]!] &&
      state[SLOT_STICKERS[slot + 2]!] === state[SLOT_STICKERS[slot + 3]!]
    )
      count += 1;
  }
  return count;
}

/**
 * Macro gốc là một 3-cycle wing giữ tâm. Gói bởi chuỗi chuẩn bị T (T, macro, T⁻¹) thì vẫn giữ tâm và
 * chỉ đổi ba wing khác. Với mỗi macro gốc, một lần BFS trên vị trí ba wing cho biết chuỗi T ngắn nhất
 * tới từng bộ ba, nên mọi bộ ba wing đều đạt được.
 */
export type CycleBase = {
  tokens: string[];
  /** Nhãn dán đầu của ba wing. */
  roots: [number, number, number];
  /** Chỉ số (trong [root0, partner0, root1, partner1, root2, partner2]) của ảnh từng nhãn dán qua macro. */
  imageIndex: number[];
  parent: Map<number, number>;
  via: Map<number, number>;
};

const tripleKey = (a: number, b: number, c: number) => (a * SIZE + b) * SIZE + c;

function buildCycleBase(source: string): CycleBase | null {
  const tokens = source.split(" ");
  const perm = composeTokens(tokens);
  const moved = WING_STICKERS.filter(sticker => perm[sticker] !== sticker);
  if (moved.length !== 6 || !keepsCenters(perm)) return null;
  const wings = [...new Set(moved.map(sticker => Math.min(sticker, WING_PARTNER[sticker]!)))];
  if (wings.length !== 3 || !moved.every(sticker => moved.includes(perm[sticker]!))) return null;
  const roots = wings.sort((a, b) => a - b) as [number, number, number];
  const support = roots.flatMap(root => [root, WING_PARTNER[root]!]);
  const imageIndex = support.map(sticker => support.indexOf(perm[sticker]!));
  if (imageIndex.some(index => index < 0)) return null;
  const parent = new Map<number, number>([[tripleKey(...roots), -1]]);
  const via = new Map<number, number>();
  const moveInverse = SETUP_MOVES.map(move => inverseOf(permOf(move)));
  let frontier: [number, number, number][] = [roots];
  while (frontier.length) {
    const next: [number, number, number][] = [];
    for (const [x, y, z] of frontier) {
      const from = tripleKey(x, y, z);
      for (let index = 0; index < SETUP_MOVES.length; index += 1) {
        const inverse = moveInverse[index]!;
        const nx = inverse[x]!;
        const ny = inverse[y]!;
        const nz = inverse[z]!;
        const key = tripleKey(nx, ny, nz);
        if (parent.has(key)) continue;
        parent.set(key, from);
        via.set(key, index);
        next.push([nx, ny, nz]);
      }
    }
    frontier = next;
  }
  return { tokens, roots, imageIndex, parent, via };
}

let cycleBases: CycleBase[] | null = null;
export function getCycleBases(): CycleBase[] {
  if (cycleBases) return cycleBases;
  const chosen: CycleBase[] = [];
  const seen = new Set<string>();
  for (const source of EDGE_MACRO_SOURCE) {
    const base = buildCycleBase(source);
    if (!base) continue;
    const key = base.roots.join(",");
    if (seen.has(key)) continue;
    seen.add(key);
    chosen.push(base);
    if (chosen.length >= 6) break;
  }
  cycleBases = chosen;
  return chosen;
}

export function setupFor(base: CycleBase, key: number): string[] {
  const tokens: string[] = [];
  for (let at = key; base.parent.get(at) !== -1; at = base.parent.get(at)!) tokens.push(SETUP_MOVES[base.via.get(at)!]!);
  return tokens;
}

export type ParityMacro = { tokens: string[]; perm: Uint8Array };
let parityMacros: { tokens: string[]; perm: Uint8Array }[] | null = null;
export function getParityMacros() {
  if (parityMacros) return parityMacros;
  const setups: string[][] = [[], ...FACE_SEQUENCES];
  const seen = new Set<string>();
  const macros: { tokens: string[]; perm: Uint8Array }[] = [];
  for (const base of [OLL_PARITY, PLL_PARITY]) {
    for (const setup of setups) {
      const tokens = simplifyTokens([...setup, ...base, ...invertTokens(setup)]);
      const perm = composeTokens(tokens);
      if (isIdentity(perm) || !keepsCenters(perm) || !keepsAnchor(perm)) continue;
      const key = perm.join(",");
      if (seen.has(key)) continue;
      seen.add(key);
      macros.push({ tokens, perm });
    }
  }
  parityMacros = macros.sort((a, b) => a.tokens.length - b.tokens.length);
  return parityMacros;
}

/** Hoán vị không đổi chỗ nhãn dán nào trong `stickers`. */
export function keepsStickers(perm: Uint8Array, stickers: ReadonlySet<number>): boolean {
  for (const sticker of stickers) if (perm[sticker] !== sticker) return false;
  return true;
}

/** Ghép cạnh: chọn 3-cycle wing làm tăng nhiều nhất số cạnh đã ghép; đổi tính chẵn lẻ bằng parity khi kẹt. */
export function pairEdges(state: State, moves: string[], preserved?: ReadonlySet<number>): State {
  const bases = getCycleBases();
  if (!bases.length) throw new FourByFourUnsolvableError();
  let current = state;
  let parityUsed = 0;
  const saved = new Uint8Array(6);
  const destinations = new Int16Array(6);
  const sources = new Int16Array(6);
  for (let step = 0; step < 80; step += 1) {
    const have = pairCount(current);
    if (have >= 12) return current;
    const work = Uint8Array.from(current);
    let best: { base: CycleBase; key: number; score: number; cost: number } | null = null;
    for (const base of bases) {
      for (const key of base.parent.keys()) {
        const z = key % SIZE;
        const y = Math.floor(key / SIZE) % SIZE;
        const x = Math.floor(key / (SIZE * SIZE));
        sources[0] = x;
        sources[1] = WING_PARTNER[x]!;
        sources[2] = y;
        sources[3] = WING_PARTNER[y]!;
        sources[4] = z;
        sources[5] = WING_PARTNER[z]!;
        if (preserved && sources.some(sticker => preserved.has(sticker))) continue;
        for (let i = 0; i < 6; i += 1) destinations[i] = sources[base.imageIndex[i]!]!;
        for (let i = 0; i < 6; i += 1) saved[i] = work[destinations[i]!]!;
        for (let i = 0; i < 6; i += 1) work[destinations[i]!] = current[sources[i]!]!;
        const score = pairCount(work);
        for (let i = 0; i < 6; i += 1) work[destinations[i]!] = saved[i]!;
        if (score <= have) continue;
        let cost = 0;
        for (let at = key; base.parent.get(at) !== -1; at = base.parent.get(at)!) cost += 1;
        if (!best || score > best.score || (score === best.score && cost < best.cost)) best = { base, key, score, cost };
      }
    }
    if (best) {
      const setup = setupFor(best.base, best.key);
      const tokens = simplifyTokens([...setup, ...best.base.tokens, ...invertTokens(setup)]);
      current = applyTokens(current, tokens);
      moves.push(...tokens);
      continue;
    }
    // Kẹt vì tính chẵn lẻ: lật một cạnh đã ghép (hoặc đổi chỗ hai cạnh) bằng macro parity rồi thử lại.
    if (parityUsed >= 3) throw new FourByFourUnsolvableError();
    const parity = getParityMacros().find(
      macro =>
        (!preserved || keepsStickers(macro.perm, preserved)) && pairCount(applyPerm(current, macro.perm)) >= have
    );
    if (!parity) throw new FourByFourUnsolvableError();
    parityUsed += 1;
    current = applyPerm(current, parity.perm);
    moves.push(...parity.tokens);
  }
  throw new FourByFourUnsolvableError();
}

// --- Chuẩn hoá hướng khối -----------------------------------------------------------------------

const anchorSolved = (state: State) => state[ANCHOR_D] === 3 && state[ANCHOR_L] === 4 && state[ANCHOR_B] === 5;
const ROTATIONS = ["x", "x'", "x2", "y", "y'", "y2", "z", "z'", "z2"];

export function rotationToAnchor(state: State): string[] {
  if (anchorSolved(state)) return [];
  let frontier: { state: State; path: string[] }[] = [{ state, path: [] }];
  const seen = new Set([fromState(state)]);
  for (let depth = 1; depth <= 3; depth += 1) {
    const next: typeof frontier = [];
    for (const node of frontier) {
      for (const move of ROTATIONS) {
        const moved = applyPerm(node.state, permOf(move));
        const key = fromState(moved);
        if (seen.has(key)) continue;
        seen.add(key);
        const path = [...node.path, move];
        if (anchorSolved(moved)) return path;
        next.push({ state: moved, path });
      }
    }
    frontier = next;
  }
  throw new FourByFourUnsolvableError();
}

// --- Đổi sang 3×3 và parity -----------------------------------------------------------------------

/** Trạng thái 54 nhãn dán của khối 3×3 tương ứng khi mọi cạnh đã ghép và tâm đã đúng. */
export function reduceToThreeByThree(state: State): string {
  const out = SOLVED_FAST_STATE.split("");
  const facesOf = (facelets: readonly number[]) => facelets.map(index => FACE_LETTERS.indexOf(faceOf(index)));
  for (const facelets of CORNERS) {
    const faces = facesOf(facelets);
    const cubie = CORNER_CUBIES.get([...faces].sort().join(""))!;
    facelets.forEach((index, i) => {
      const sticker = cubie.find(candidate => faceIndexOf(candidate) === faces[i])!;
      out[index] = FACE_LETTERS[state[sticker]!]!;
    });
  }
  for (const facelets of EDGES) {
    const faces = facesOf(facelets);
    const slot = SLOT_LIST.find(item => [...item.faces].sort().join("") === [...faces].sort().join(""))!;
    facelets.forEach((index, i) => {
      const first = state[slot.a.byFace.get(faces[i]!)!]!;
      const second = state[slot.b.byFace.get(faces[i]!)!]!;
      if (first !== second) throw new FourByFourUnsolvableError("Cạnh chưa ghép.");
      out[index] = FACE_LETTERS[first]!;
    });
  }
  return out.join("");
}

const AXIS_RANK: Record<string, number> = { U: 0, D: 0, F: 1, B: 1, L: 2, R: 2 };
const sortedColors = (state: string, facelets: readonly number[]) => facelets.map(i => state[i]!).sort().join("");

function permutationParity(order: readonly number[]): number {
  const seen = new Array<boolean>(order.length).fill(false);
  let parity = 0;
  for (let start = 0; start < order.length; start += 1) {
    if (seen[start]) continue;
    let length = 0;
    for (let at = start; !seen[at]; at = order[at]!) {
      seen[at] = true;
      length += 1;
    }
    parity += length - 1;
  }
  return parity % 2;
}

/** Parity của khối 3×3 đã reduce: `oll` (số cạnh lật lẻ) và `pll` (hoán vị cạnh và góc khác tính chẵn lẻ). */
export function threeByThreeParity(facelets: string): { oll: boolean; pll: boolean } {
  let flips = 0;
  const edgeOrder: number[] = [];
  EDGES.forEach(slot => {
    const colors = slot.map(i => facelets[i]!);
    const home = EDGES.findIndex(
      candidate => sortedColors(SOLVED_FAST_STATE, candidate) === colors.slice().sort().join("")
    );
    edgeOrder.push(home);
    const rank = colors.map(color => AXIS_RANK[color]!);
    const priority = rank[0]! <= rank[1]! ? 0 : 1;
    const slotHigh = AXIS_RANK[faceOf(slot[0]!)]! <= AXIS_RANK[faceOf(slot[1]!)]! ? 0 : 1;
    if (priority !== slotHigh) flips += 1;
  });
  const cornerOrder = CORNERS.map(slot => {
    const colors = slot.map(i => facelets[i]!).sort().join("");
    return CORNERS.findIndex(candidate => sortedColors(SOLVED_FAST_STATE, candidate) === colors);
  });
  return {
    oll: flips % 2 === 1,
    pll: permutationParity(edgeOrder) !== permutationParity(cornerOrder),
  };
}

// --- Giải ---------------------------------------------------------------------------------------

/** Giải một trạng thái 4×4 (96 nhãn dán). */
export function solveFourByFour(facelets: string): FourByFourSolution {
  if (facelets.length !== SIZE) throw new FourByFourUnsolvableError();
  const start = toState(facelets);
  const phases: LblPhase[] = [];
  const rotation = rotationToAnchor(start);
  let state = applyTokens(start, rotation);
  phases.push({ name: "redRotate", moves: rotation });

  const centerMoves: string[] = [];
  state = solveCenters(state, centerMoves);
  phases.push({ name: "redCenters", moves: simplifyTokens(centerMoves) });

  const edgeMoves: string[] = [];
  state = pairEdges(state, edgeMoves);
  phases.push({ name: "redEdges", moves: simplifyTokens(edgeMoves) });

  const parityMoves: string[] = [];
  if (threeByThreeParity(reduceToThreeByThree(state)).oll) {
    state = applyTokens(state, OLL_PARITY);
    parityMoves.push(...OLL_PARITY);
  }
  if (threeByThreeParity(reduceToThreeByThree(state)).pll) {
    state = applyTokens(state, PLL_PARITY);
    parityMoves.push(...PLL_PARITY);
  }
  phases.push({ name: "redParity", moves: parityMoves });

  const threeByThree = solveBeginner(reduceToThreeByThree(state));
  phases.push(...threeByThree.phases);
  state = applyTokens(state, threeByThree.moves);
  if (fromState(state) !== nxnSolvedState(N)) throw new FourByFourUnsolvableError();

  const kept = phases.filter(phase => phase.moves.length > 0);
  return { moves: kept.flatMap(phase => phase.moves), phases: kept };
}

/** Giải một scramble 4×4 (ký hiệu WCA: R U F Rw Uw Fw 2R ... x y z). */
export async function solveFourByFourScramble(scramble: string): Promise<FourByFourSolution> {
  const tokens = parseNxnMoves(scramble);
  if (!tokens.length) throw new FourByFourScrambleError();
  let state = toState(nxnSolvedState(N));
  for (const token of tokens) {
    if (!nxnMovePerm(N, token)) throw new FourByFourScrambleError(`Nước đi không hợp lệ: ${token}`);
    state = applyPerm(state, permOf(token));
  }
  return solveFourByFour(fromState(state));
}
