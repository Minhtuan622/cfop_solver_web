import { simplifyTokens, invertTokens } from "../fourByFourReduction";
import { BIG_CUBE_MACROS } from "./bigCubeMacros";
import {
  getCubeModel,
  inversePerm,
  pieceHomes,
  pieceTwist,
  type CubeModel,
  type CubeState,
  type Orbit,
  type Perm,
} from "./bigCubeModel";

/**
 * Thư viện 3-cycle cho từng orbit của khối N×N. Mỗi macro gốc chỉ đổi đúng ba mảnh cùng orbit, nên
 * "chuẩn bị T, macro, T⁻¹" cũng chỉ đổi ba mảnh. Với mỗi macro, BFS trên bộ ba nhãn dán gốc cho chuỗi T ngắn
 * nhất tới mọi bộ ba, nên mọi 3-cycle có hướng đều thực hiện được.
 */

export class BigCubeUnsolvableError extends Error {
  constructor(message = "Không giải được trạng thái này") {
    super(message);
    this.name = "BigCubeUnsolvableError";
  }
}

/** Hoán vị cần thiết có tính chẵn lẻ lẻ: cần macro parity trước. */
export class BigCubeParityError extends BigCubeUnsolvableError {
  constructor(readonly orbitLabel: string) {
    super(`Parity ở orbit ${orbitLabel}`);
    this.name = "BigCubeParityError";
  }
}

type Base = {
  tokens: string[];
  roots: [number, number, number];
  next: [number, number, number];
  parent: Map<number, number>;
  via: Map<number, number>;
  depth: Map<number, number>;
};

type Library = {
  model: CubeModel;
  orbit: Orbit;
  setups: string[];
  bases: Base[];
  best: Map<string, { base: Base; key: number; cost: number }>;
};

const libraries = new Map<string, Library>();

const setupMovesFor = (n: number) => {
  const out: string[] = [];
  for (const face of "RUFLDB") for (const suffix of ["", "'", "2"]) out.push(`${face}${suffix}`);
  for (const face of "RUF")
    for (let depth = 2; depth < n; depth += 1) for (const suffix of ["", "'", "2"]) out.push(`${depth}${face}${suffix}`);
  return out;
};

const classKey = (a: number, b: number, c: number) => {
  const min = Math.min(a, b, c);
  if (a === min) return `${a},${b},${c}`;
  if (b === min) return `${b},${c},${a}`;
  return `${c},${a},${b}`;
};

function buildBase(model: CubeModel, orbit: Orbit, setups: string[], inverses: Perm[], source: string): Base | null {
  const tokens = source.split(" ");
  const perm = model.compose(tokens);
  const moved: number[] = [];
  for (let sticker = 0; sticker < model.size; sticker += 1) if (perm[sticker] !== sticker) moved.push(sticker);
  if (!moved.length || moved.some(sticker => model.orbitOf[sticker] !== orbit.index)) return null;
  const ids = [...new Set(moved.map(sticker => model.idOf[sticker]!))].sort((a, b) => a - b);
  if (ids.length !== 3) return null;
  const roots = ids.map(id => moved.find(sticker => model.idOf[sticker] === id)!) as [number, number, number];
  const next = roots.map(root => ids.indexOf(model.idOf[perm[root]!]!)) as [number, number, number];
  if (next.some(index => index < 0) || new Set(next).size !== 3 || next.some((value, index) => value === index)) return null;
  const size = model.size;
  const keyOf = (a: number, b: number, c: number) => (a * size + b) * size + c;
  const start = keyOf(roots[0], roots[1], roots[2]);
  const parent = new Map<number, number>([[start, -1]]);
  const via = new Map<number, number>();
  const depth = new Map<number, number>([[start, 0]]);
  let frontier: [number, number, number][] = [[roots[0], roots[1], roots[2]]];
  while (frontier.length) {
    const nextFrontier: [number, number, number][] = [];
    for (const [x, y, z] of frontier) {
      const from = keyOf(x, y, z);
      for (let index = 0; index < setups.length; index += 1) {
        const inverse = inverses[index]!;
        const nx = inverse[x]!;
        const ny = inverse[y]!;
        const nz = inverse[z]!;
        const key = keyOf(nx, ny, nz);
        if (parent.has(key)) continue;
        parent.set(key, from);
        via.set(key, index);
        depth.set(key, depth.get(from)! + 1);
        nextFrontier.push([nx, ny, nz]);
      }
    }
    frontier = nextFrontier;
  }
  return { tokens, roots, next, parent, via, depth };
}

const splitKey = (model: CubeModel, key: number): [number, number, number] => {
  const size = model.size;
  return [Math.floor(key / (size * size)), Math.floor(key / size) % size, key % size];
};

function cycleOfKey(model: CubeModel, base: Base, key: number): [number, number, number] {
  const ids = splitKey(model, key).map(sticker => model.idOf[sticker]!);
  // Nội dung ở ids[i] chuyển sang ids[next[i]].
  return [ids[0]!, ids[base.next[0]]!, ids[base.next[base.next[0]]]!];
}

export function getLibrary(n: number, orbit: Orbit): Library {
  const id = `${n}:${orbit.label}`;
  const cached = libraries.get(id);
  if (cached) return cached;
  const model = getCubeModel(n);
  const setups = setupMovesFor(n);
  const inverses = setups.map(token => inversePerm(model.perm(token)));
  const sources = (BIG_CUBE_MACROS[n]?.[orbit.label] ?? []).flatMap(source => [
    source,
    invertTokens(source.split(" ")).join(" "),
  ]);
  const bases: Base[] = [];
  const seen = new Set<string>();
  for (const source of sources) {
    const base = buildBase(model, orbit, setups, inverses, source);
    if (!base) continue;
    const signature = `${base.roots.join(",")}|${base.next.join("")}`;
    if (seen.has(signature)) continue;
    seen.add(signature);
    bases.push(base);
  }
  const best = new Map<string, { base: Base; key: number; cost: number }>();
  for (const base of bases)
    for (const [key, depth] of base.depth) {
      const name = classKey(...cycleOfKey(model, base, key));
      const cost = depth * 2 + base.tokens.length;
      const current = best.get(name);
      if (!current || cost < current.cost) best.set(name, { base, key, cost });
    }
  const library = { model, orbit, setups, bases, best };
  libraries.set(id, library);
  return library;
}

function opTokens(library: Library, base: Base, key: number): string[] {
  const setup: string[] = [];
  for (let at = key; base.parent.get(at) !== -1; at = base.parent.get(at)!) setup.push(library.setups[base.via.get(at)!]!);
  return simplifyTokens([...setup, ...base.tokens, ...invertTokens(setup)]);
}

/** Chuỗi nước thực hiện 3-cycle a → b → c (nội dung ở a sang b, b sang c, c sang a) trong `orbit`. */
export function threeCycleMoves(n: number, orbit: Orbit, a: number, b: number, c: number): string[] {
  const library = getLibrary(n, orbit);
  const entry = library.best.get(classKey(a, b, c));
  if (!entry) throw new BigCubeUnsolvableError(`Thiếu 3-cycle ${orbit.label}: ${a},${b},${c}`);
  return opTokens(library, entry.base, entry.key);
}

// --- Lập kế hoạch với buffer -----------------------------------------------------------------------------------

export type CycleStep = { buffer: number; first: number; second: number };

export function permutationSign(home: readonly number[]): number {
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

/**
 * Lần theo `home` (home[i] = nơi nội dung đang ở i phải về) bằng 3-cycle buffer → x → y. Hoán vị phải chẵn.
 * Sửa `home` tại chỗ tới khi mọi mảnh đúng chỗ.
 */
export function planCycles(home: number[], buffer: number): CycleStep[] {
  const steps: CycleStep[] = [];
  const unsolved = (except: number[]) => home.findIndex((value, index) => value !== index && !except.includes(index));
  for (let guard = 0; guard < 400; guard += 1) {
    let x: number;
    let y: number;
    if (home[buffer] !== buffer) {
      x = home[buffer]!;
      y = home[x]!;
      if (y === buffer) {
        y = unsolved([buffer, x]);
        if (y < 0) throw new BigCubeParityError("plan");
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
  throw new BigCubeUnsolvableError();
}

/** Mảnh đệm mặc định: mảnh sai chỗ đầu tiên (nên chu trình đầu không cần ngắt). */
export const pickBuffer = (home: readonly number[], preferred?: number) =>
  preferred !== undefined && preferred >= 0 && home[preferred] !== preferred
    ? preferred
    : Math.max(0, home.findIndex((value, index) => value !== index));

export type OrbitStep = { first: number; second: number; moves: string[] };

/** Thực hiện kế hoạch trên trạng thái thật, trả về trạng thái mới, các nước và từng bước. */
export function runPlan(
  n: number,
  orbit: Orbit,
  state: CubeState,
  home: number[],
  buffer: number,
  fixedBuffer = false
): { state: CubeState; moves: string[]; steps: OrbitStep[]; buffer: number } {
  const model = getCubeModel(n);
  const chosen = fixedBuffer ? buffer : pickBuffer(home, buffer);
  let current = state;
  const moves: string[] = [];
  const steps: OrbitStep[] = [];
  for (const step of planCycles(home, chosen)) {
    const tokens = threeCycleMoves(n, orbit, step.buffer, step.first, step.second);
    current = model.apply(current, tokens);
    moves.push(...tokens);
    steps.push({ first: step.first, second: step.second, moves: tokens });
  }
  return { state: current, moves, steps, buffer: chosen };
}

// --- Xoắn góc và lật cạnh giữa --------------------------------------------------------------------------------

type OrientationOp = { tokens: string[]; cost: number; added: number[] };

export const orientationModulus = (orbit: Orbit) => (orbit.kind === "corner" ? 3 : 2);

function orientationOps(n: number, orbit: Orbit, a: number, b: number, c: number): OrientationOp[] {
  const model = getCubeModel(n);
  const library = getLibrary(n, orbit);
  const target = classKey(a, b, c);
  const solved = model.solved();
  const ops: OrientationOp[] = [];
  for (const base of library.bases)
    for (const [key, depth] of base.depth) {
      if (classKey(...cycleOfKey(model, base, key)) !== target) continue;
      const tokens = opTokens(library, base, key);
      const result = model.apply(solved, tokens);
      const homes = pieceHomes(model, orbit, result);
      const added = [a, b, c].map(slot => {
        const landed = homes.findIndex(home => home === slot);
        return pieceTwist(model, orbit, result, landed, slot);
      });
      ops.push({ tokens, cost: depth * 2 + base.tokens.length, added });
    }
  return ops;
}

function orientationPair(n: number, orbit: Orbit, slots: [number, number, number], need: [number, number, number]) {
  const modulus = orientationModulus(orbit);
  let best: { tokens: string[]; cost: number } | null = null;
  const cycles: [number, number, number][] = [
    [slots[0], slots[1], slots[2]],
    [slots[0], slots[2], slots[1]],
  ];
  for (const [a, b, c] of cycles) {
    const ops = orientationOps(n, orbit, a, b, c);
    const want = [a, b, c].map(slot => need[slots.indexOf(slot)]!);
    for (const first of ops)
      for (const second of ops) {
        const delta = [0, 1, 2].map(index => (first.added[index]! - second.added[index]! + modulus) % modulus);
        if (!delta.every((value, index) => value === want[index])) continue;
        const cost = first.cost + second.cost;
        if (!best || cost < best.cost) best = { tokens: [...first.tokens, ...invertTokens(second.tokens)], cost };
      }
  }
  return best;
}

/** Sửa xoắn (góc) hoặc lật (cạnh giữa) cho các mảnh đã về đúng chỗ. `only`: chỉ sửa những vị trí này (và bạn đồng hành). */
export function fixOrientation(
  n: number,
  orbit: Orbit,
  state: CubeState,
  options: { only?: ReadonlySet<number>; avoid?: ReadonlySet<number> } = {}
): { state: CubeState; moves: string[]; pairs: [number, number][] } {
  const model = getCubeModel(n);
  const modulus = orientationModulus(orbit);
  const total = orbit.pieces.length;
  let current = state;
  const moves: string[] = [];
  const pairs: [number, number][] = [];
  const read = (s: CubeState) => {
    const homes = pieceHomes(model, orbit, s);
    return homes.map((home, id) => (home === id ? pieceTwist(model, orbit, s, id, home) : 0));
  };
  for (let guard = 0; guard < total; guard += 1) {
    const twists = read(current);
    const bad = twists.map((value, slot) => (value && (!options.only || options.only.has(slot)) ? slot : -1)).filter(slot => slot >= 0);
    if (!bad.length) break;
    const p = bad[0]!;
    const others = Array.from({ length: total }, (_, slot) => slot).filter(slot => slot !== p && !options.avoid?.has(slot));
    const q =
      others.find(slot => twists[slot] && (twists[slot]! + twists[p]!) % modulus === 0) ??
      others.find(slot => twists[slot]) ??
      others[0]!;
    const need: [number, number, number] = [(modulus - twists[p]!) % modulus, twists[p]!, 0];
    let applied = false;
    for (const third of others.filter(slot => slot !== q)) {
      const pair = orientationPair(n, orbit, [p, q, third], need);
      if (!pair) continue;
      const next = model.apply(current, pair.tokens);
      const badCount = (list: number[]) => list.filter((value, slot) => value && (!options.only || options.only.has(slot))).length;
      if (badCount(read(next)) >= badCount(twists)) continue;
      current = next;
      moves.push(...pair.tokens);
      pairs.push([p, q]);
      applied = true;
      break;
    }
    if (!applied) throw new BigCubeUnsolvableError(`Không sửa được xoắn/lật ở ${orbit.label}`);
  }
  return { state: current, moves, pairs };
}
