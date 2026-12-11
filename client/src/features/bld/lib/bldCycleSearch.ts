import { fastMovePermutation } from "@/lib/fastCube";

type Perm = readonly number[];
type CycleKind = "edge" | "corner";

const FACE_MOVES = ["U", "R", "F", "D", "L", "B"];
const SLICE_MOVES = ["M"];
const movesFor = (kind: CycleKind) => [...FACE_MOVES, ...(kind === "edge" ? SLICE_MOVES : [])].flatMap(face => [face, `${face}'`, `${face}2`]);
const IDENTITY: Perm = Array.from({ length: 54 }, (_, index) => index);

const FACE_BASE = [0, 36, 18, 9, 45, 27]; // Speffz thứ tự mặt: U L F R B D
const CORNER_GRID = [0, 2, 8, 6];
const EDGE_GRID = [1, 5, 7, 3];
const CORNER_SLOTS: readonly (readonly number[])[] = [
  [8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11], [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51],
];
const EDGE_PARTNER = new Map<number, number>(
  [[1, 46], [3, 37], [5, 10], [7, 19], [12, 23], [14, 48], [16, 32], [21, 41], [25, 28], [30, 43], [34, 52], [39, 50]].flatMap(([a, b]) => [[a, b] as const, [b, a] as const])
);

function letterFacelet(letter: string, kind: CycleKind) {
  const index = letter.charCodeAt(0) - 65;
  const face = Math.floor(index / 4);
  return FACE_BASE[face] + (kind === "corner" ? CORNER_GRID : EDGE_GRID)[index % 4];
}

/** Các sticker của cùng một mảnh, bắt đầu từ sticker của chữ này, theo chiều kim đồng hồ. */
function slotFacelets(facelet: number, kind: CycleKind): number[] {
  if (kind === "edge") return [facelet, EDGE_PARTNER.get(facelet) as number];
  const slot = CORNER_SLOTS.find(item => item.includes(facelet)) as readonly number[];
  const start = slot.indexOf(facelet);
  return [0, 1, 2].map(offset => slot[(start + offset) % 3]);
}

const compose = (first: Perm, second: Perm): number[] => first.map(target => second[target]);
const inverse = (perm: Perm): number[] => {
  const out = Array<number>(54);
  perm.forEach((target, source) => (out[target] = source));
  return out;
};
const invertMove = (move: string) => (move.endsWith("'") ? move.slice(0, -1) : move.endsWith("2") ? move : `${move}'`);
const invertSequence = (sequence: readonly string[]) => [...sequence].reverse().map(invertMove);
const sequencePerm = (sequence: readonly string[]) => sequence.reduce<Perm>((acc, move) => compose(acc, fastMovePermutation(move) as Perm), IDENTITY);
const permKey = (perm: Perm) => perm.reduce((out, target, source) => (target === source ? out : `${out}${source}>${target},`), "");

/** Hoán vị sticker của vòng 3 `letters[0] → letters[1] → letters[2]`. */
export function cyclePermutation(kind: CycleKind, letters: readonly [string, string, string]): number[] {
  const slots = letters.map(letter => slotFacelets(letterFacelet(letter, kind), kind));
  const perm = [...IDENTITY];
  slots.forEach((slot, index) => {
    const next = slots[(index + 1) % 3];
    slot.forEach((facelet, position) => (perm[facelet] = next[position]));
  });
  return perm;
}

function sequences(maxLength: number, moves: readonly string[]): string[][] {
  const all: string[][] = [[]];
  let layer: string[][] = [[]];
  for (let length = 0; length < maxLength; length += 1) {
    const next: string[][] = [];
    for (const sequence of layer)
      for (const move of moves) if (!sequence.length || sequence[sequence.length - 1][0] !== move[0]) next.push([...sequence, move]);
    all.push(...next);
    layer = next;
  }
  return all;
}

const tables: Partial<Record<CycleKind, Map<string, string[]>>> = {};

function buildTable(kind: CycleKind) {
  const moves = movesFor(kind);
  const pieceSize = kind === "corner" ? 9 : 6;
  const bases = new Map<string, string[]>();
  const shorter = sequences(1, moves).filter(item => item.length);
  const short = sequences(2, moves).filter(item => item.length);
  const longer = sequences(3, moves).filter(item => item.length);
  const families: [string[][], string[][]][] = [[longer, shorter], [shorter, longer], [short, short]];
  for (const [firsts, seconds] of families)
    for (const first of firsts)
      for (const second of seconds) {
        if (first[0][0] === second[0][0]) continue;
        const algorithm = [...first, ...second, ...invertSequence(first), ...invertSequence(second)];
        const key = permKey(sequencePerm(algorithm));
        const changed = key.split(",").length - 1;
        if (changed !== pieceSize) continue;
        const known = bases.get(key);
        if (!known || known.length > algorithm.length) bases.set(key, algorithm);
      }
  const result = new Map<string, string[]>();
  const baseList = [...bases.values()].map(algorithm => ({ algorithm, perm: sequencePerm(algorithm) }));
  for (const setup of sequences(2, moves)) {
    const setupPerm = sequencePerm(setup);
    const setupInverse = inverse(setupPerm);
    const setupBack = invertSequence(setup);
    for (const base of baseList) {
      const key = permKey(compose(compose(setupPerm, base.perm), setupInverse));
      const algorithm = [...setup, ...base.algorithm, ...setupBack];
      const known = result.get(key);
      if (!known || known.length > algorithm.length) result.set(key, algorithm);
    }
  }
  return result;
}

/** Tìm công thức (setup + commutator) cho đúng hoán vị này; `null` nếu không có. */
export function findCycleAlgorithm(kind: CycleKind, perm: Perm): string[] | null {
  const table = (tables[kind] ??= buildTable(kind));
  return table.get(permKey(perm)) ?? null;
}

/** Công thức tự tính (setup + commutator) cho khoá vòng 3 như "CGH"; `null` nếu không có. */
export function generateCycleAlgorithm(kind: CycleKind, key: string): string | null {
  const perm = cyclePermutation(kind, Array.from(key) as [string, string, string]);
  if (new Set(perm).size !== 54) return null;
  return findCycleAlgorithm(kind, perm)?.join(" ") ?? null;
}
