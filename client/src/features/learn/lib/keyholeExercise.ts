import { applyFastMoves, SOLVED_FAST_STATE } from "@/lib/fastCube";

/**
 * Explicit instructional case only, in the studio grip (white D, green F).
 * The FL slot is unsolved; we temporarily borrow its corner position to
 * insert the FR edge, then undo D. The result is still an unfinished solve.
 */
export const KEYHOLE_SETUP = "L' U L D R U R' D'";
// A genuine pseudo pairing: the FL corner is inserted beside the FR edge while
// D is offset. D' restores both fronts, with the last layer still unsolved.
export const PSEUDO_SETUP = "R U R' U R U2 R' D R U R' D'";
export const KEYHOLE_MOVES = ["D", "R", "U'", "R'", "D'"] as const;

const CROSS_STICKERS = [28, 25, 32, 16, 34, 52, 30, 43] as const;
const CORNERS = {
  DRF: [29, 15, 26], DFL: [27, 24, 44], DBR: [35, 51, 17], DLB: [33, 42, 53],
  URF: [8, 9, 20], UFL: [6, 18, 38], ULB: [0, 36, 47], UBR: [2, 45, 11],
} as const;
const EDGES = {
  FR: [23, 12], FL: [21, 41], BR: [48, 14], BL: [50, 39],
  UR: [5, 10], UF: [7, 19], UL: [3, 37], UB: [1, 46],
  DR: [32, 16], DF: [28, 25], DL: [30, 43], DB: [34, 52],
} as const;
const SLOTS = { FR: "DRF", FL: "DFL", BR: "DBR", BL: "DLB" } as const;

const matchesSolved = (state: string, indices: readonly number[]) => indices.every(index => state[index] === SOLVED_FAST_STATE[index]);
const identity = (state: string, indices: readonly number[]) => indices.map(index => state[index]).sort().join("");

function piecePosition<T extends string>(
  state: string,
  positions: Record<T, readonly number[]>,
  target: T
): T | null {
  const wanted = identity(SOLVED_FAST_STATE, positions[target]);
  return (Object.keys(positions) as T[]).find(position => identity(state, positions[position]) === wanted) ?? null;
}

export type KeyholeSlot = keyof typeof SLOTS;
export type KeyholeCheckpoint = {
  state: string;
  cross: boolean;
  slots: Record<KeyholeSlot, { corner: boolean; edge: boolean }>;
  targetCorner: keyof typeof CORNERS | null;
  otherCorner: keyof typeof CORNERS | null;
  targetEdge: keyof typeof EDGES | null;
};

/** Derive every displayed status from the replayed sticker state. */
export function inspectKeyholeCheckpoint(state: string): KeyholeCheckpoint {
  const slot = (key: KeyholeSlot) => ({
    corner: matchesSolved(state, CORNERS[SLOTS[key]]),
    edge: matchesSolved(state, EDGES[key]),
  });
  return {
    state,
    cross: matchesSolved(state, CROSS_STICKERS),
    slots: { FR: slot("FR"), FL: slot("FL"), BR: slot("BR"), BL: slot("BL") },
    targetCorner: piecePosition(state, CORNERS, "DRF"),
    otherCorner: piecePosition(state, CORNERS, "DFL"),
    targetEdge: piecePosition(state, EDGES, "FR"),
  };
}

export function keyholeCheckpoints(pseudo = false): KeyholeCheckpoint[] {
  let state = applyFastMoves(SOLVED_FAST_STATE, pseudo ? PSEUDO_SETUP : KEYHOLE_SETUP);
  const checkpoints = [inspectKeyholeCheckpoint(state)];
  for (const move of KEYHOLE_MOVES) {
    state = applyFastMoves(state, move);
    checkpoints.push(inspectKeyholeCheckpoint(state));
  }
  return checkpoints;
}
