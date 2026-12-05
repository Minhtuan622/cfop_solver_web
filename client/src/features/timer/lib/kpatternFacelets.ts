import type { KPattern } from "cubing/kpuzzle";

const REID_CORNERS = [
  "UFR", "URB", "UBL", "ULF", "DRF", "DFL", "DLB", "DBR",
] as const;
const REID_EDGES = [
  "UF", "UR", "UB", "UL", "DF", "DR", "DB", "DL", "FR", "FL", "BR", "BL",
] as const;
const CENTER_LETTERS = ["U", "L", "F", "R", "B", "D"] as const;

export const CORNER_SLOTS = [
  [8, 20, 9],
  [2, 11, 45],
  [0, 47, 36],
  [6, 38, 18],
  [29, 15, 26],
  [27, 24, 44],
  [33, 42, 53],
  [35, 51, 17],
] as const;
export const EDGE_SLOTS = [
  [7, 19],
  [5, 10],
  [1, 46],
  [3, 37],
  [28, 25],
  [32, 16],
  [34, 52],
  [30, 43],
  [23, 12],
  [21, 41],
  [48, 14],
  [50, 39],
] as const;
export const CENTER_SLOTS = [4, 40, 22, 13, 49, 31] as const;

function rotateLeft(value: string, offset: number): string {
  return value.slice(offset) + value.slice(0, offset);
}

export function kpatternToFacelets(pattern: KPattern): string {
  const { CORNERS, EDGES, CENTERS } = pattern.patternData;
  const facelets = new Array<string>(54).fill("U");

  for (let position = 0; position < 8; position += 1) {
    const piece = CORNERS.pieces[position]!;
    const orientation = CORNERS.orientation[position]!;
    const rotated = rotateLeft(REID_CORNERS[piece], orientation);
    const slots = CORNER_SLOTS[position]!;
    for (let slot = 0; slot < 3; slot += 1) {
      facelets[slots[slot]!] = rotated[slot]!;
    }
  }
  for (let position = 0; position < 12; position += 1) {
    const piece = EDGES.pieces[position]!;
    const orientation = EDGES.orientation[position]!;
    const rotated = rotateLeft(REID_EDGES[piece], orientation);
    const slots = EDGE_SLOTS[position]!;
    for (let slot = 0; slot < 2; slot += 1) {
      facelets[slots[slot]!] = rotated[slot]!;
    }
  }
  for (let position = 0; position < 6; position += 1) {
    const piece = CENTERS.pieces[position]!;
    facelets[CENTER_SLOTS[position]!] = CENTER_LETTERS[piece]!;
  }

  return facelets.join("");
}

const CORNER_LOOKUP = new Map<string, [number, number]>();
const EDGE_LOOKUP = new Map<string, [number, number]>();
REID_CORNERS.forEach((name, piece) => {
  for (let turn = 0; turn < 3; turn += 1) CORNER_LOOKUP.set(rotateLeft(name, turn), [piece, turn]);
});
REID_EDGES.forEach((name, piece) => {
  for (let turn = 0; turn < 2; turn += 1) EDGE_LOOKUP.set(rotateLeft(name, turn), [piece, turn]);
});

/** Piece and orientation behind each position of a facelet string, or null when it is not a real cube state. */
export function faceletsToPieces(facelets: string) {
  if (facelets.length !== 54) return null;
  const corners: Array<[number, number]> = [];
  for (const slots of CORNER_SLOTS) {
    const found = CORNER_LOOKUP.get(slots.map(index => facelets[index]).join(""));
    if (!found) return null;
    corners.push(found);
  }
  const edges: Array<[number, number]> = [];
  for (const slots of EDGE_SLOTS) {
    const found = EDGE_LOOKUP.get(slots.map(index => facelets[index]).join(""));
    if (!found) return null;
    edges.push(found);
  }
  const centers = CENTER_SLOTS.map(index => CENTER_LETTERS.indexOf(facelets[index] as (typeof CENTER_LETTERS)[number]));
  if (centers.some(piece => piece < 0)) return null;
  const distinct = (values: number[], size: number) => new Set(values).size === size;
  if (!distinct(corners.map(([piece]) => piece), 8) || !distinct(edges.map(([piece]) => piece), 12)) return null;
  return { corners, edges, centers };
}

type KPuzzle = Awaited<
  ReturnType<typeof import("cubing/puzzles")["puzzles"]["3x3x3"]["kpuzzle"]>
>;

let kpuzzlePromise: Promise<KPuzzle> | null = null;

export function getKpuzzle(): Promise<KPuzzle> {
  if (!kpuzzlePromise) {
    kpuzzlePromise = import("cubing/puzzles").then(
      mod => mod.puzzles["3x3x3"].kpuzzle(),
    );
  }
  return kpuzzlePromise;
}

let SOLVED_PATTERN: KPattern | null = null;

export async function getSolvedPattern(): Promise<KPattern> {
  if (!SOLVED_PATTERN) {
    SOLVED_PATTERN = (await getKpuzzle()).defaultPattern();
  }
  return SOLVED_PATTERN;
}

export async function patternFromAlg(alg: string): Promise<KPattern> {
  const { Alg } = await import("cubing/alg");
  return (await getKpuzzle()).defaultPattern().applyAlg(new Alg(alg));
}

/** Builds a 3x3 pattern from a Kociemba facelet string (URFDLB), as smart cubes report it. */
export async function faceletsToKPattern(facelets: string): Promise<KPattern | null> {
  const pieces = faceletsToPieces(facelets);
  if (!pieces) return null;
  const [{ KPattern }, kpuzzle] = await Promise.all([import("cubing/kpuzzle"), getKpuzzle()]);
  const solved = kpuzzle.defaultPattern().patternData as Record<string, { pieces: number[]; orientation: number[] }>;
  return new KPattern(kpuzzle, {
    ...solved,
    CORNERS: { pieces: pieces.corners.map(([piece]) => piece), orientation: pieces.corners.map(([, turn]) => turn) },
    EDGES: { pieces: pieces.edges.map(([piece]) => piece), orientation: pieces.edges.map(([, turn]) => turn) },
    CENTERS: { ...solved.CENTERS, pieces: pieces.centers },
  } as never);
}
