import { nxnMovePerm, nxnSolvedState, nxnStickerAt, parseNxnMoves } from "@/lib/nxnCube";
import { CENTER_MACRO_SOURCE } from "./fourByFourCenterMacros";
import { EDGE_MACRO_SOURCE } from "./fourByFourEdgeMacros";
import {
  FourByFourScrambleError,
  FourByFourUnsolvableError,
  applyPerm,
  applyTokens,
  fromState,
  invertTokens,
  rotationToAnchor,
  simplifyTokens,
  toState,
  type State,
} from "./fourByFourReduction";

/**
 * 4×4 BLD (bịt mắt): bộ giải tự viết trên mô hình 96 nhãn dán của `nxnCube`. Lời giải là một dãy 3-cycle
 * "chuẩn bị T, macro, hoàn nguyên T⁻¹" theo kiểu 3-style: mỗi orbit (wing, góc, tâm) có một mảnh đệm
 * (buffer) cố định; lần theo chu trình của mảnh đệm cho dãy đích (memo) và mỗi cặp đích là một 3-cycle
 * buffer → đích 1 → đích 2.
 *
 * - Wing: 24 mảnh phân biệt (mỗi wing có hướng cố định theo vị trí nên hai wing cùng cạnh không lẫn).
 * - Góc: hoán vị trước (bỏ qua xoắn), rồi sửa xoắn bằng cặp 3-cycle cùng ba góc nhưng khác hướng xoắn.
 * - Tâm: 4 mảnh cùng màu như nhau nên được gán đích tuỳ ý; chọn cách gán chẵn để khỏi cần parity tâm.
 * - Parity: góc lẻ sửa bằng alg đổi hai góc và hai wing; wing lẻ sửa bằng một lớp trong (2R).
 * Mọi macro là 3-cycle thuần (chỉ đổi đúng ba mảnh cùng loại), nên bọc bởi T vẫn chỉ đổi ba mảnh.
 */

const N = 4;
const SIZE = 96;
export const FOUR_BLD_PHASE_NAMES = [
  "bldRotate",
  "bldParity",
  "bldWings",
  "bldCorners",
  "bldTwist",
  "bldCenters",
] as const;

const faceOf = (sticker: number) => Math.floor(sticker / 16);
const FACE_LETTER = "URFDLB";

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

// --- Hình học: góc, wing, tâm ------------------------------------------------------------------------

const CENTER_STICKER_LIST: number[] = [];
const CORNER_GROUPS: number[][] = [];
const WING_GROUPS: number[][] = [];
{
  const groups = new Map<string, number[]>();
  for (let sticker = 0; sticker < SIZE; sticker += 1) {
    const key = nxnStickerAt(N, sticker).position.join(",");
    groups.set(key, [...(groups.get(key) ?? []), sticker]);
  }
  for (const stickers of groups.values()) {
    if (stickers.length === 1) CENTER_STICKER_LIST.push(stickers[0]!);
    else if (stickers.length === 2) WING_GROUPS.push(stickers);
    else CORNER_GROUPS.push([...stickers].sort((a, b) => a - b));
  }
}
CORNER_GROUPS.sort((a, b) => a.map(faceOf).join("").localeCompare(b.map(faceOf).join("")));

const cornerOf = new Int16Array(SIZE).fill(-1);
CORNER_GROUPS.forEach((stickers, id) => stickers.forEach(sticker => (cornerOf[sticker] = id)));
const centerOf = new Int16Array(SIZE).fill(-1);
CENTER_STICKER_LIST.forEach((sticker, id) => (centerOf[sticker] = id));
const wingOf = new Int16Array(SIZE).fill(-1);
WING_GROUPS.forEach((stickers, id) => stickers.forEach(sticker => (wingOf[sticker] = id)));

const GENERATORS = ["R", "U", "F", "L", "D", "B", "2R", "2U", "2F"].map(permOf);

/** Với mỗi wing, hai nhãn dán theo thứ tự cố định (không đổi qua mọi nước đi vì wing là vật cứng). */
const WING_A = new Int16Array(24);
const WING_B = new Int16Array(24);
{
  const done = new Uint8Array(24);
  const first = WING_GROUPS[0]!;
  WING_A[0] = first[0]!;
  WING_B[0] = first[1]!;
  done[0] = 1;
  const queue = [0];
  while (queue.length) {
    const wing = queue.shift()!;
    for (const perm of GENERATORS) {
      const a = perm[WING_A[wing]!]!;
      const b = perm[WING_B[wing]!]!;
      const next = wingOf[a]!;
      if (done[next]) {
        if (WING_A[next] !== a || WING_B[next] !== b) throw new Error("Thứ tự nhãn dán wing không nhất quán");
        continue;
      }
      WING_A[next] = a;
      WING_B[next] = b;
      done[next] = 1;
      queue.push(next);
    }
  }
}
const WING_HOME_BY_PAIR = new Int16Array(36).fill(-1);
for (let wing = 0; wing < 24; wing += 1) WING_HOME_BY_PAIR[faceOf(WING_A[wing]!) * 6 + faceOf(WING_B[wing]!)] = wing;

/** Thứ tự vòng quanh góc (chiều cố định) của ba nhãn dán: succ[nhãn dán] là nhãn dán kế. */
const SUCC = new Int16Array(SIZE).fill(-1);
{
  const done = new Uint8Array(8);
  const first = CORNER_GROUPS[0]!;
  SUCC[first[0]!] = first[1]!;
  SUCC[first[1]!] = first[2]!;
  SUCC[first[2]!] = first[0]!;
  done[0] = 1;
  const queue = [0];
  while (queue.length) {
    const corner = queue.shift()!;
    for (const perm of GENERATORS) {
      const stickers = CORNER_GROUPS[corner]!;
      const target = cornerOf[perm[stickers[0]!]!]!;
      if (target === corner) continue;
      for (const sticker of stickers) {
        const image = perm[sticker]!;
        const imageNext = perm[SUCC[sticker]!]!;
        if (done[target]) {
          if (SUCC[image] !== imageNext) throw new Error("Chiều vòng quanh góc không nhất quán");
        } else SUCC[image] = imageNext;
      }
      if (!done[target]) {
        done[target] = 1;
        queue.push(target);
      }
    }
  }
}
const CORNER_REF = CORNER_GROUPS.map(stickers => stickers.find(sticker => faceOf(sticker) === 0 || faceOf(sticker) === 3)!);

// --- Đọc trạng thái ------------------------------------------------------------------------------------

const CORNER_KEY_TO_HOME = new Map<string, number>(
  CORNER_GROUPS.map((stickers, id) => [stickers.map(faceOf).sort().join(""), id])
);

/** home[vị trí] = vị trí đúng của góc đang nằm ở đó (bỏ qua xoắn). */
function cornerHomes(state: State): number[] {
  return CORNER_GROUPS.map(stickers => {
    const home = CORNER_KEY_TO_HOME.get(stickers.map(sticker => state[sticker]!).sort().join(""));
    if (home === undefined) throw new FourByFourUnsolvableError();
    return home;
  });
}

function wingHomes(state: State): number[] {
  return Array.from({ length: 24 }, (_, wing) => {
    const home = WING_HOME_BY_PAIR[state[WING_A[wing]!]! * 6 + state[WING_B[wing]!]!]!;
    if (home < 0) throw new FourByFourUnsolvableError();
    return home;
  });
}

/** Xoắn của góc ở vị trí `slot` (0, 1 hoặc 2) so với vị trí đúng của nó; cộng được khi xoay cả khối cứng. */
function twistAt(state: State, slot: number, home: number): number {
  const refColor = faceOf(CORNER_REF[home]!);
  const at = CORNER_GROUPS[slot]!.find(sticker => state[sticker] === refColor)!;
  let sticker = CORNER_REF[slot]!;
  for (let k = 0; k < 3; k += 1) {
    if (sticker === at) return k;
    sticker = SUCC[sticker]!;
  }
  return 0;
}

function permutationSign(home: readonly number[]): number {
  const seen = new Set<number>();
  let transpositions = 0;
  for (let start = 0; start < home.length; start += 1) {
    if (seen.has(start)) continue;
    let length = 0;
    for (let at = start; !seen.has(at); at = home[at]!) {
      seen.add(at);
      length += 1;
    }
    transpositions += length - 1;
  }
  return transpositions % 2;
}

/** Gán đích cho 24 tâm: mảnh đúng chỗ giữ nguyên; các mảnh cùng màu như nhau nên chọn cách gán chẵn. */
function centerHomes(state: State): number[] {
  const home = new Array<number>(24).fill(-1);
  const colorOf = (id: number) => state[CENTER_STICKER_LIST[id]!]!;
  const targetFace = (id: number) => faceOf(CENTER_STICKER_LIST[id]!);
  const taken = new Set<number>();
  for (let id = 0; id < 24; id += 1) {
    if (colorOf(id) === targetFace(id)) {
      home[id] = id;
      taken.add(id);
    }
  }
  for (let id = 0; id < 24; id += 1) {
    if (home[id] >= 0) continue;
    const target = Array.from({ length: 24 }, (_, other) => other).find(
      other => !taken.has(other) && targetFace(other) === colorOf(id)
    );
    if (target === undefined) throw new FourByFourUnsolvableError();
    home[id] = target;
    taken.add(target);
  }
  if (permutationSign(home) === 1) {
    const pair = (() => {
      for (let a = 0; a < 24; a += 1)
        for (let b = a + 1; b < 24; b += 1)
          if (colorOf(a) === colorOf(b) && home[a] !== a && home[b] !== b) return [a, b] as const;
      for (let a = 0; a < 24; a += 1)
        for (let b = a + 1; b < 24; b += 1) if (colorOf(a) === colorOf(b)) return [a, b] as const;
      return null;
    })();
    if (!pair) throw new FourByFourUnsolvableError();
    [home[pair[0]], home[pair[1]]] = [home[pair[1]]!, home[pair[0]]!];
  }
  return home;
}

// --- Tên hiển thị ------------------------------------------------------------------------------------

const FACE_DIRECTION: [number, number][] = FACE_LETTER.split("").map(letter => {
  const centers = CENTER_STICKER_LIST.filter(sticker => FACE_LETTER[faceOf(sticker)] === letter);
  const position = nxnStickerAt(N, centers[0]!).position;
  const axis = position.findIndex(value => Math.abs(value) === 3);
  return [axis, Math.sign(position[axis]!)];
});
const faceAt = (axis: number, sign: number) =>
  FACE_LETTER[FACE_DIRECTION.findIndex(([a, s]) => a === axis && s === sign)]!;
const FACE_ORDER = "UDFBRL";
const byFaceOrder = (letters: string[]) => [...letters].sort((a, b) => FACE_ORDER.indexOf(a) - FACE_ORDER.indexOf(b)).join("");

export const cornerName = (id: number) => byFaceOrder(CORNER_GROUPS[id]!.map(sticker => FACE_LETTER[faceOf(sticker)]!));
export const wingName = (id: number) => {
  const a = WING_A[id]!;
  const position = nxnStickerAt(N, a).position;
  const along = position.findIndex(value => Math.abs(value) === 1);
  const faces = [a, WING_B[id]!].map(sticker => FACE_LETTER[faceOf(sticker)]!);
  return `${byFaceOrder(faces)}${faceAt(along, Math.sign(position[along]!)).toLowerCase()}`;
};
export const centerName = (id: number) => {
  const position = nxnStickerAt(N, CENTER_STICKER_LIST[id]!).position;
  const faceAxis = position.findIndex(value => Math.abs(value) === 3);
  const face = FACE_LETTER[faceOf(CENTER_STICKER_LIST[id]!)]!;
  const sides = [0, 1, 2].filter(axis => axis !== faceAxis).map(axis => faceAt(axis, Math.sign(position[axis]!)));
  return `${face}${byFaceOrder(sides).toLowerCase()}`;
};

// --- Thư viện 3-cycle ------------------------------------------------------------------------------------

type Kind = "corner" | "wing" | "center";
const ID_OF: Record<Kind, Int16Array> = { corner: cornerOf, wing: wingOf, center: centerOf };

const SETUP_MOVES = ["R", "U", "F", "L", "D", "B", "2R", "3R", "2U", "3U", "2F", "3F"].flatMap(face =>
  ["", "'", "2"].map(suffix => `${face}${suffix}`)
);
const SETUP_INVERSE = SETUP_MOVES.map(move => inverseOf(permOf(move)));

type Base = {
  kind: Kind;
  tokens: string[];
  roots: number[];
  next: number[];
  parent: Map<number, number>;
  via: Map<number, number>;
  depth: Map<number, number>;
};

const tripleKey = (a: number, b: number, c: number) => (a * SIZE + b) * SIZE + c;
const splitKey = (key: number): [number, number, number] => [
  Math.floor(key / (SIZE * SIZE)),
  Math.floor(key / SIZE) % SIZE,
  key % SIZE,
];

function buildBase(kind: Kind, source: string): Base | null {
  const tokens = source.split(" ");
  const perm = composeTokens(tokens);
  const ids = ID_OF[kind];
  const moved: number[] = [];
  for (let sticker = 0; sticker < SIZE; sticker += 1) if (perm[sticker] !== sticker) moved.push(sticker);
  if (!moved.length || moved.some(sticker => ids[sticker]! < 0)) return null;
  const idList = [...new Set(moved.map(sticker => ids[sticker]!))].sort((a, b) => a - b);
  if (idList.length !== 3) return null;
  const roots = idList.map(id => moved.find(sticker => ids[sticker] === id)!);
  const next = roots.map(root => idList.indexOf(ids[perm[root]!]!));
  if (next.some(index => index < 0) || new Set(next).size !== 3 || next.some((value, index) => value === index)) return null;
  const parent = new Map<number, number>([[tripleKey(roots[0]!, roots[1]!, roots[2]!), -1]]);
  const via = new Map<number, number>();
  const depth = new Map<number, number>([[tripleKey(roots[0]!, roots[1]!, roots[2]!), 0]]);
  let frontier: [number, number, number][] = [[roots[0]!, roots[1]!, roots[2]!]];
  while (frontier.length) {
    const nextFrontier: [number, number, number][] = [];
    for (const [x, y, z] of frontier) {
      const from = tripleKey(x, y, z);
      for (let index = 0; index < SETUP_MOVES.length; index += 1) {
        const inverse = SETUP_INVERSE[index]!;
        const nx = inverse[x]!;
        const ny = inverse[y]!;
        const nz = inverse[z]!;
        const key = tripleKey(nx, ny, nz);
        if (parent.has(key)) continue;
        parent.set(key, from);
        via.set(key, index);
        depth.set(key, depth.get(from)! + 1);
        nextFrontier.push([nx, ny, nz]);
      }
    }
    frontier = nextFrontier;
  }
  return { kind, tokens, roots, next, parent, via, depth };
}

function setupOf(base: Base, key: number): string[] {
  const tokens: string[] = [];
  for (let at = key; base.parent.get(at) !== -1; at = base.parent.get(at)!) tokens.push(SETUP_MOVES[base.via.get(at)!]!);
  return tokens;
}
const opTokens = (base: Base, key: number) => {
  const setup = setupOf(base, key);
  return simplifyTokens([...setup, ...base.tokens, ...invertTokens(setup)]);
};

/** Chu trình có hướng a → b → c (nội dung ở a chuyển sang b...), quay để bắt đầu từ id nhỏ nhất. */
const classKey = (a: number, b: number, c: number) => {
  const min = Math.min(a, b, c);
  if (a === min) return `${a},${b},${c}`;
  if (b === min) return `${b},${c},${a}`;
  return `${c},${a},${b}`;
};

function cycleOfKey(base: Base, key: number): [number, number, number] {
  const stickers = splitKey(key);
  const ids = stickers.map(sticker => ID_OF[base.kind][sticker]!);
  // Nội dung ở ids[i] chuyển sang ids[next[i]].
  return [ids[0]!, ids[base.next[0]!]!, ids[base.next[base.next[0]!]!]!];
}

const CORNER_MACROS = [
  "R U R' D R U' R' D'",
  "R' F R' B2 R F' R' B2 R2",
  "R U' R' D R U R' D'",
  "R' D' R U' R' D R U",
  "R U2 R' D R U2 R' D'",
  "R' D R U' R' D' R U",
  "R2 D R' U2 R D' R' U2 R'",
  "R U R' D' R U' R' D",
  "R' U' R D' R' U R D",
  "R2 U R U R' U' R' U' R' U R'",
];

type Library = { bases: Base[]; best: Map<string, { base: Base; key: number; cost: number }> };
const libraries = new Map<Kind, Library>();

function sourcesFor(kind: Kind): string[] {
  if (kind === "corner") return CORNER_MACROS;
  return (kind === "wing" ? EDGE_MACRO_SOURCE : CENTER_MACRO_SOURCE).slice();
}

function getLibrary(kind: Kind): Library {
  const cached = libraries.get(kind);
  if (cached) return cached;
  const bases: Base[] = [];
  const seen = new Set<string>();
  const limit = kind === "corner" ? 8 : 6;
  const sources = sourcesFor(kind).flatMap(source => [source, invertTokens(source.split(" ")).join(" ")]);
  for (const source of sources) {
    const base = buildBase(kind, source);
    if (!base) continue;
    const signature = `${base.roots.join(",")}|${base.next.join("")}`;
    if (seen.has(signature)) continue;
    seen.add(signature);
    bases.push(base);
    if (bases.length >= limit) break;
  }
  const best = new Map<string, { base: Base; key: number; cost: number }>();
  for (const base of bases)
    for (const [key, depth] of base.depth) {
      const cycle = cycleOfKey(base, key);
      const name = classKey(...cycle);
      const cost = depth * 2 + base.tokens.length;
      const current = best.get(name);
      if (!current || cost < current.cost) best.set(name, { base, key, cost });
    }
  const library = { bases, best };
  libraries.set(kind, library);
  return library;
}

/** Chuỗi nước thực hiện 3-cycle a → b → c của loại mảnh `kind`. */
export function threeCycleMoves(kind: Kind, a: number, b: number, c: number): string[] {
  const entry = getLibrary(kind).best.get(classKey(a, b, c));
  if (!entry) throw new FourByFourUnsolvableError();
  return opTokens(entry.base, entry.key);
}

// --- Theo dõi chu trình với buffer ----------------------------------------------------------------------

export type BldCycleStep = { buffer: number; first: number; second: number };

/**
 * Lần theo `home` (home[i] = nơi nội dung đang ở i phải về) bằng 3-cycle buffer → x → y. Trả về dãy bước
 * và để `home` ở trạng thái đã giải. Cần hoán vị chẵn.
 */
export function planCycles(home: number[], buffer: number): BldCycleStep[] {
  const steps: BldCycleStep[] = [];
  const unsolved = (except: number[]) => home.findIndex((value, index) => value !== index && !except.includes(index));
  for (let guard = 0; guard < 200; guard += 1) {
    let x: number;
    let y: number;
    if (home[buffer] !== buffer) {
      x = home[buffer]!;
      y = home[x]!;
      if (y === buffer) {
        y = unsolved([buffer, x]);
        if (y < 0) throw new FourByFourUnsolvableError();
      }
    } else {
      x = unsolved([buffer]);
      if (x < 0) return steps;
      y = home[x]!;
    }
    steps.push({ buffer, first: x, second: y });
    const [hb, hx, hy] = [home[buffer]!, home[x]!, home[y]!];
    home[x] = hb;
    home[y] = hx;
    home[buffer] = hy;
  }
  throw new FourByFourUnsolvableError();
}

// --- Parity ------------------------------------------------------------------------------------------------

/** Đổi chỗ hai góc và hai wing (alg parity BLD 4×4 quen thuộc). */
export const BLD_PARITY_ALG = "Rw2 B2 U2 Lw U2 Rw' U2 Rw U2 F2 Rw F2 Lw' B2 Rw2";
/** Chỉ đổi chẵn lẻ wing: một lớp trong. */
export const BLD_WING_PARITY_ALG = "2R";

// --- Xoắn góc ------------------------------------------------------------------------------------------------

type TwistOp = { tokens: string[]; cost: number; added: number[] };

/** Mọi op 3-cycle của lớp (a → b → c) kèm xoắn cộng thêm cho góc bắt đầu ở a, b, c. */
function twistOpsFor(a: number, b: number, c: number): TwistOp[] {
  const target = classKey(a, b, c);
  const library = getLibrary("corner");
  const ops: TwistOp[] = [];
  const solved = toState(nxnSolvedState(N));
  for (const base of library.bases)
    for (const [key, depth] of base.depth) {
      const cycle = cycleOfKey(base, key);
      if (classKey(...cycle) !== target) continue;
      const tokens = opTokens(base, key);
      const result = applyTokens(solved, tokens);
      const homes = cornerHomes(result);
      const added = [a, b, c].map(slot => {
        const landed = homes.findIndex(home => home === slot);
        return twistAt(result, landed, slot);
      });
      ops.push({ tokens, cost: depth * 2 + base.tokens.length, added });
    }
  return ops;
}

/** Hai op cùng lớp 3-cycle: op1 rồi op2⁻¹ trả các góc về chỗ cũ và chỉ cộng xoắn `add` cho a, b, c. */
function twistPair(slots: [number, number, number], need: [number, number, number]) {
  let best: { tokens: string[]; cost: number } | null = null;
  const cycles: [number, number, number][] = [
    [slots[0], slots[1], slots[2]],
    [slots[0], slots[2], slots[1]],
  ];
  for (const [a, b, c] of cycles) {
    const ops = twistOpsFor(a, b, c);
    for (const first of ops)
      for (const second of ops) {
        const delta = [0, 1, 2].map(index => (first.added[index]! - second.added[index]! + 3) % 3);
        const want = [a, b, c].map(slot => need[slots.indexOf(slot)]!);
        if (delta.every((value, index) => value === want[index])) {
          const cost = first.cost + second.cost;
          if (!best || cost < best.cost) best = { tokens: [...first.tokens, ...invertTokens(second.tokens)], cost };
        }
      }
  }
  return best;
}

// --- Bộ giải ------------------------------------------------------------------------------------------------------

export type BldMemoStep = { kind: "wing" | "corner" | "center" | "twist" | "parity"; label: string; moves: string[] };

export type FourByFourBldSolution = {
  moves: string[];
  phases: { name: string; moves: string[]; note?: string }[];
  steps: BldMemoStep[];
  memo: {
    rotation: string[];
    parity: string[];
    wings: { buffer: string; targets: string[] };
    corners: { buffer: string; targets: string[] };
    twists: string[];
    centers: { buffer: string; targets: string[] };
  };
};

export const WING_BUFFER = 0;
export const CORNER_BUFFER = CORNER_GROUPS.findIndex(stickers => stickers.map(faceOf).sort().join("") === "012"); // UFR
export const CENTER_BUFFER = 0;

const memoLine = (orbit: { buffer: string; targets: string[] }) =>
  orbit.targets.length ? `${orbit.buffer}: ${orbit.targets.join(", ")}` : "";

function sourceName(kind: "wing" | "corner" | "center", id: number) {
  return kind === "wing" ? wingName(id) : kind === "corner" ? cornerName(id) : centerName(id);
}

function runOrbit(
  kind: "wing" | "corner" | "center",
  home: number[],
  buffer: number,
  state: State,
  steps: BldMemoStep[],
  moves: string[],
  targets: string[]
): State {
  let current = state;
  for (const step of planCycles(home, buffer)) {
    const tokens = threeCycleMoves(kind, step.buffer, step.first, step.second);
    current = applyTokens(current, tokens);
    moves.push(...tokens);
    const label = `${sourceName(kind, step.first)} ${sourceName(kind, step.second)}`;
    targets.push(label);
    steps.push({ kind, label, moves: tokens });
  }
  return current;
}

/** Giải 4×4 theo kiểu BLD từ chuỗi 96 nhãn dán (U R F D L B, 16 mỗi mặt). */
export function solveFourByFourBld(facelets: string): FourByFourBldSolution {
  if (facelets.length !== SIZE) throw new FourByFourUnsolvableError();
  let state = toState(facelets);
  const steps: BldMemoStep[] = [];
  const phases: { name: string; moves: string[]; note?: string }[] = [];
  const memo: FourByFourBldSolution["memo"] = {
    rotation: [],
    parity: [],
    wings: { buffer: wingName(WING_BUFFER), targets: [] },
    corners: { buffer: cornerName(CORNER_BUFFER), targets: [] },
    twists: [],
    centers: { buffer: centerName(CENTER_BUFFER), targets: [] },
  };

  const rotation = rotationToAnchor(state);
  state = applyTokens(state, rotation);
  memo.rotation = rotation;
  phases.push({ name: "bldRotate", moves: rotation });

  // Parity: thử các tổ hợp alg cho tới khi góc và wing đều chẵn.
  const parityMoves: string[] = [];
  const parityOptions: string[][] = [
    [],
    [BLD_PARITY_ALG],
    [BLD_WING_PARITY_ALG],
    [BLD_PARITY_ALG, BLD_WING_PARITY_ALG],
  ];
  const parityLabels = ["", "corner+wing", "wing", "corner+wing, wing"];
  let parityChosen = -1;
  parityOptions.some((algs, index) => {
    const tokens = algs.flatMap(alg => alg.split(" "));
    const tried = applyTokens(state, tokens);
    if (permutationSign(cornerHomes(tried)) === 0 && permutationSign(wingHomes(tried)) === 0) {
      parityChosen = index;
      parityMoves.push(...tokens);
      return true;
    }
    return false;
  });
  if (parityChosen < 0) throw new FourByFourUnsolvableError();
  state = applyTokens(state, parityMoves);
  phases.push({ name: "bldParity", moves: parityMoves });
  if (parityMoves.length) {
    memo.parity = [parityLabels[parityChosen]!];
    steps.push({ kind: "parity", label: parityLabels[parityChosen]!, moves: parityMoves });
  }

  const wingMoves: string[] = [];
  state = runOrbit("wing", wingHomes(state), WING_BUFFER, state, steps, wingMoves, memo.wings.targets);
  phases.push({ name: "bldWings", moves: wingMoves, note: memoLine(memo.wings) });

  const cornerMoves: string[] = [];
  state = runOrbit("corner", cornerHomes(state), CORNER_BUFFER, state, steps, cornerMoves, memo.corners.targets);
  phases.push({ name: "bldCorners", moves: cornerMoves, note: memoLine(memo.corners) });

  // Xoắn: các góc đã về đúng chỗ, còn lệch xoắn. Mỗi lần sửa hai góc bằng một cặp 3-cycle.
  const twistMoves: string[] = [];
  const twisted = () => CORNER_GROUPS.map((_, slot) => twistAt(state, slot, slot));
  for (let guard = 0; guard < 8; guard += 1) {
    const twists = twisted();
    const bad = twists.map((value, slot) => (value ? slot : -1)).filter(slot => slot >= 0);
    if (!bad.length) break;
    const p = bad[0]!;
    const q =
      bad.find(slot => slot !== p && (twists[slot]! + twists[p]!) % 3 === 0) ??
      bad.find(slot => slot !== p) ??
      CORNER_GROUPS.findIndex((_, slot) => slot !== p);
    // p nhận phần bù của xoắn của nó, q nhận phần ngược lại để tổng xoắn của khối giữ nguyên.
    const need: [number, number, number] = [(3 - twists[p]!) % 3, twists[p]!, 0];
    let applied = false;
    for (const third of CORNER_GROUPS.map((_, slot) => slot).filter(slot => slot !== p && slot !== q)) {
      const pair = twistPair([p, q, third], need);
      if (!pair) continue;
      const next = applyTokens(state, pair.tokens);
      const after = CORNER_GROUPS.map((_, slot) => twistAt(next, slot, slot));
      if (after.filter(Boolean).length >= twists.filter(Boolean).length) continue;
      state = next;
      twistMoves.push(...pair.tokens);
      const label = `${cornerName(p)} ${cornerName(q)}`;
      memo.twists.push(label);
      steps.push({ kind: "twist", label, moves: pair.tokens });
      applied = true;
      break;
    }
    if (!applied) throw new FourByFourUnsolvableError();
  }
  phases.push({ name: "bldTwist", moves: twistMoves, note: memo.twists.join(", ") });

  const centerMoves: string[] = [];
  state = runOrbit("center", centerHomes(state), CENTER_BUFFER, state, steps, centerMoves, memo.centers.targets);
  phases.push({ name: "bldCenters", moves: centerMoves, note: memoLine(memo.centers) });

  if (fromState(state) !== nxnSolvedState(N)) throw new FourByFourUnsolvableError();
  const kept = phases.filter(phase => phase.moves.length > 0);
  return { moves: kept.flatMap(phase => phase.moves), phases: kept, steps, memo };
}

export async function solveFourByFourBldScramble(scramble: string): Promise<FourByFourBldSolution> {
  const tokens = parseNxnMoves(scramble);
  if (!tokens.length) throw new FourByFourScrambleError();
  let state = toState(nxnSolvedState(N));
  for (const token of tokens) {
    const perm = nxnMovePerm(N, token);
    if (!perm) throw new FourByFourScrambleError(`Nước đi không hợp lệ: ${token}`);
    state = applyPerm(state, Uint8Array.from(perm));
  }
  return solveFourByFourBld(fromState(state));
}
