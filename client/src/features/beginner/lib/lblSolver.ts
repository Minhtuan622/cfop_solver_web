import { applyFastMoves, parseFastMoves, SOLVED_FAST_STATE } from "@/lib/fastCube";

/**
 * Bộ giải phương pháp cơ bản (layer-by-layer) cho người mới.
 *
 * Làm việc trên 54 sticker của `fastCube` (thứ tự U R F D L B). Lời giải dùng đúng các công thức
 * người mới được dạy (daisy, "sexy move", chèn cạnh tầng giữa, F R U R' U' F', Sune, A-perm,
 * U-perm), không tìm đường ngắn nhất. Tầng 1 nằm ở mặt D của khối đã lật: lời giải bắt đầu bằng
 * `x2` (úp mặt U xuống) và kết thúc bằng `x2` để trả khối về hướng ban đầu.
 */

export type LblPhase = { name: string; moves: string[] };
export type LblSolution = { moves: string[]; phases: LblPhase[] };

/** Tên giai đoạn, dịch bằng khoá `phase.<tên>`. */
export const LBL_PHASE_NAMES = [
  "lblFlip",
  "lblDaisy",
  "lblCross",
  "lblCorners",
  "lblMiddle",
  "lblTopCross",
  "lblTopOrient",
  "lblTopCorners",
  "lblTopEdges",
  "lblFlipBack",
] as const;

export class LblUnsolvableError extends Error {
  constructor(message = "Không giải được trạng thái này bằng phương pháp cơ bản.") {
    super(message);
    this.name = "LblUnsolvableError";
  }
}

const FACES = "URFDLB";
export const faceOf = (index: number) => FACES[Math.floor(index / 9)]!;

// Facelet của từng góc (URF UFL ULB UBR DFR DLF DBL DRB) và cạnh (UR UF UL UB DR DF DL DB FR FL BL BR).
export const CORNERS: readonly (readonly number[])[] = [
  [8, 9, 20], [6, 18, 38], [0, 36, 47], [2, 45, 11],
  [29, 26, 15], [27, 44, 24], [33, 53, 42], [35, 17, 51],
];
export const EDGES: readonly (readonly number[])[] = [
  [5, 10], [7, 19], [3, 37], [1, 46], [32, 16], [28, 25],
  [30, 43], [34, 52], [23, 12], [21, 41], [50, 39], [48, 14],
];

const FACE_MOVES = ["U", "R", "F", "D", "L", "B"].flatMap(face => [face, `${face}'`, `${face}2`]);
const OPPOSITE: Record<string, string> = { U: "D", D: "U", R: "L", L: "R", F: "B", B: "F" };

/** Quay công thức quanh trục dọc: `k` = số bước F→R→B→L. */
export function turnFrame(alg: string, k: number): string {
  const ring = ["F", "R", "B", "L"];
  return parseFastMoves(alg)
    .map(move => {
      const index = ring.indexOf(move[0]!);
      return index < 0 ? move : ring[(index + k) % 4] + move.slice(1);
    })
    .join(" ");
}

const SEXY = "R U R' U'";
const RIGHT_INSERT = "U R U' R' U' F' U F";
const LEFT_INSERT = "U' L' U L U F U' F'";
const LINE_ALG = "F R U R' U' F'";
const L_ALG = "F U R U' R' F'";
const SUNE = "R U R' U R U2 R'";
const ANTI_SUNE = "R U2 R' U' R U' R'";
const A_PERM = "R' F R' B2 R F' R' B2 R2";
const U_PERM_A = "R U' R U R U R U' R' U' R2";
const U_PERM_B = "R2 U R U R' U' R' U' R' U R'";

export const TURN_U = ["", "U", "U2", "U'"];

export class Cube {
  state: string;
  moves: string[] = [];
  constructor(state: string) {
    this.state = state;
  }
  apply(alg: string) {
    const list = parseFastMoves(alg);
    if (!list.length) return;
    this.state = applyFastMoves(this.state, list.join(" "));
    this.moves.push(...list);
  }
}

const slotSolved = (state: string, facelets: readonly number[]) =>
  facelets.every(index => state[index] === faceOf(index));

export const cornerSolved = (state: string, slot: number) => slotSolved(state, CORNERS[slot]!);
const edgeSolved = (state: string, slot: number) => slotSolved(state, EDGES[slot]!);

const sorted = (letters: string[]) => [...letters].sort().join("");

/** Vị trí hiện tại của mảnh thuộc ô `home` (góc hoặc cạnh). */
function locate(state: string, kind: "corner" | "edge", home: number) {
  const table = kind === "corner" ? CORNERS : EDGES;
  const want = sorted(table[home]!.map(faceOf));
  for (let slot = 0; slot < table.length; slot += 1) {
    if (sorted(table[slot]!.map(index => state[index]!)) === want) return slot;
  }
  throw new LblUnsolvableError();
}

/** Bước U (U, U2, U') đưa một mảnh vào ô thoả `accept`; null nếu không có. */
export function turnUntil(state: string, accept: (state: string) => boolean): string | null {
  for (const turn of TURN_U) {
    if (accept(turn ? applyFastMoves(state, turn) : state)) return turn;
  }
  return null;
}

// --- Tầng 1: hoa cúc (daisy) -------------------------------------------------------------

const daisyCount = (state: string) =>
  [0, 1, 2, 3].filter(slot => state[EDGES[slot]![0]!] === "D").length;

function searchMoves(start: string, goal: (state: string) => boolean, maxDepth: number): string[] {
  if (goal(start)) return [];
  type Node = { state: string; path: string[] };
  let frontier: Node[] = [{ state: start, path: [] }];
  const seen = new Set([start]);
  for (let depth = 1; depth <= maxDepth; depth += 1) {
    const next: Node[] = [];
    for (const node of frontier) {
      const last = node.path[node.path.length - 1];
      for (const move of FACE_MOVES) {
        if (last && (last[0] === move[0] || OPPOSITE[last[0]!] === move[0] && last[0]! > move[0]!)) continue;
        const state = applyFastMoves(node.state, move);
        if (seen.has(state)) continue;
        seen.add(state);
        const path = [...node.path, move];
        if (goal(state)) return path;
        next.push({ state, path });
      }
    }
    frontier = next;
  }
  throw new LblUnsolvableError();
}

function solveDaisy(cube: Cube) {
  for (let have = daisyCount(cube.state); have < 4; have = daisyCount(cube.state)) {
    const target = have + 1;
    cube.apply(searchMoves(cube.state, state => daisyCount(state) >= target, 6).join(" "));
  }
}

// --- Tầng 1: cross -----------------------------------------------------------------------

function solveCross(cube: Cube) {
  for (let guard = 0; guard < 12; guard += 1) {
    if ([4, 5, 6, 7].every(slot => edgeSolved(cube.state, slot))) return;
    let done = false;
    for (const turn of TURN_U) {
      const state = turn ? applyFastMoves(cube.state, turn) : cube.state;
      for (let slot = 0; slot < 4; slot += 1) {
        const [up, side] = EDGES[slot]!;
        if (state[up!] !== "D") continue;
        const sideFace = faceOf(side!);
        if (state[side!] !== sideFace) continue;
        cube.apply(turn);
        cube.apply(`${sideFace}2`);
        done = true;
        break;
      }
      if (done) break;
    }
    if (!done) throw new LblUnsolvableError();
  }
  throw new LblUnsolvableError();
}

// --- Tầng 1: bốn góc ----------------------------------------------------------------------

// Ô góc ở tầng D → khung công thức (mặt trước của khung) và ô góc tầng U nằm ngay trên.
const CORNER_FRAME: Record<number, { frame: number; above: number }> = {
  4: { frame: 0, above: 0 },
  7: { frame: 1, above: 3 },
  6: { frame: 2, above: 2 },
  5: { frame: 3, above: 1 },
};

export function solveCorners(cube: Cube) {
  for (let guard = 0; guard < 60; guard += 1) {
    const slot = [4, 5, 6, 7].find(candidate => !cornerSolved(cube.state, candidate));
    if (slot === undefined) return;
    const at = locate(cube.state, "corner", slot);
    if (at >= 4) {
      // Mảnh đang kẹt ở tầng dưới (sai chỗ): bật nó lên bằng một lần sexy move tại ô đó.
      cube.apply(turnFrame(SEXY, CORNER_FRAME[at]!.frame));
      continue;
    }
    const { frame, above } = CORNER_FRAME[slot]!;
    const turn = turnUntil(cube.state, state => locate(state, "corner", slot) === above);
    if (turn === null) throw new LblUnsolvableError();
    cube.apply(turn);
    for (let repeat = 0; repeat < 6 && !cornerSolved(cube.state, slot); repeat += 1) {
      cube.apply(turnFrame(SEXY, frame));
    }
    if (!cornerSolved(cube.state, slot)) throw new LblUnsolvableError();
  }
  throw new LblUnsolvableError();
}

// --- Tầng 2 --------------------------------------------------------------------------------

const RING = ["F", "R", "B", "L"];
// Ô cạnh tầng giữa → khung (mặt trước).
const MIDDLE_FRAME: Record<number, number> = { 8: 0, 11: 1, 10: 2, 9: 3 };

function solveMiddle(cube: Cube) {
  for (let guard = 0; guard < 40; guard += 1) {
    const slot = [8, 9, 10, 11].find(candidate => !edgeSolved(cube.state, candidate));
    if (slot === undefined) return;
    const at = locate(cube.state, "edge", slot);
    if (at >= 4) {
      // Cạnh kẹt ở tầng giữa: đẩy nó lên tầng trên bằng công thức chèn tại ô đó.
      cube.apply(turnFrame(RIGHT_INSERT, MIDDLE_FRAME[at]!));
      continue;
    }
    // Màu mặt hông cần trùng tâm: thử từng cách xoay U.
    let inserted = false;
    for (const turn of TURN_U) {
      const state = turn ? applyFastMoves(cube.state, turn) : cube.state;
      const now = locate(state, "edge", slot);
      if (now >= 4) continue;
      const [top, side] = EDGES[now]!;
      const sideColor = state[side!]!;
      if (faceOf(side!) !== sideColor) continue;
      const topColor = state[top!]!;
      const frame = RING.indexOf(sideColor);
      const right = RING[(frame + 1) % 4];
      cube.apply(turn);
      cube.apply(turnFrame(topColor === right ? RIGHT_INSERT : LEFT_INSERT, frame));
      inserted = true;
      break;
    }
    if (!inserted) throw new LblUnsolvableError();
  }
  throw new LblUnsolvableError();
}

// --- Tầng 3 --------------------------------------------------------------------------------

const topEdgeCount = (state: string) => [1, 3, 5, 7].filter(index => state[index] === "U").length;
const topCornerCount = (state: string) => [0, 2, 6, 8].filter(index => state[index] === "U").length;

function solveTopCross(cube: Cube) {
  for (let guard = 0; guard < 6; guard += 1) {
    const have = topEdgeCount(cube.state);
    if (have === 4) return;
    let best: { turn: string; alg: string; count: number; cost: number } | null = null;
    for (const turn of TURN_U) {
      for (const alg of [LINE_ALG, L_ALG]) {
        const state = applyFastMoves(cube.state, `${turn} ${alg}`.trim());
        const count = topEdgeCount(state);
        const cost = parseFastMoves(turn).length;
        if (count > have && (!best || count > best.count || (count === best.count && cost < best.cost))) {
          best = { turn, alg, count, cost };
        }
      }
    }
    if (!best) throw new LblUnsolvableError();
    cube.apply(best.turn);
    cube.apply(best.alg);
  }
  throw new LblUnsolvableError();
}

export type Op = { turn: string; alg: string };

/** Duyệt tổ hợp tối đa `depth` thao tác (xoay U + công thức), trả về chuỗi ngắn nhất đạt `goal`. */
export function searchOps(start: string, ops: readonly Op[], goal: (state: string) => boolean, depth: number): Op[] {
  if (goal(start)) return [];
  let frontier: { state: string; path: Op[] }[] = [{ state: start, path: [] }];
  const seen = new Set([start]);
  for (let level = 1; level <= depth; level += 1) {
    const next: typeof frontier = [];
    for (const node of frontier) {
      for (const op of ops) {
        const state = applyFastMoves(node.state, `${op.turn} ${op.alg}`.trim());
        if (seen.has(state)) continue;
        seen.add(state);
        const path = [...node.path, op];
        if (goal(state)) return path;
        next.push({ state, path });
      }
    }
    frontier = next;
  }
  throw new LblUnsolvableError();
}

export function applyOps(cube: Cube, ops: readonly Op[]) {
  for (const op of ops) {
    cube.apply(op.turn);
    cube.apply(op.alg);
  }
}

export function solveTopOrient(cube: Cube) {
  const ops = TURN_U.flatMap(turn => [SUNE, ANTI_SUNE].map(alg => ({ turn, alg })));
  applyOps(cube, searchOps(cube.state, ops, state => topCornerCount(state) === 4, 4));
}

export const alignedAfter = (state: string, accept: (aligned: string) => boolean) =>
  TURN_U.some(turn => accept(turn ? applyFastMoves(state, turn) : state));

export const topCornersSolved = (state: string) => [0, 1, 2, 3].every(slot => cornerSolved(state, slot));

function solveTopCorners(cube: Cube) {
  const ops = TURN_U.flatMap(turn => [0, 1, 2, 3].map(frame => ({ turn, alg: turnFrame(A_PERM, frame) })));
  applyOps(
    cube,
    searchOps(cube.state, ops, state => alignedAfter(state, topCornersSolved), 3)
  );
  const turn = turnUntil(cube.state, topCornersSolved);
  if (turn === null) throw new LblUnsolvableError();
  cube.apply(turn);
}

function solveTopEdges(cube: Cube) {
  const ops = [0, 1, 2, 3].flatMap(frame =>
    [U_PERM_A, U_PERM_B].map(alg => ({ turn: "", alg: turnFrame(alg, frame) }))
  );
  const solved = (state: string) => state === SOLVED_FAST_STATE;
  applyOps(cube, searchOps(cube.state, ops, state => alignedAfter(state, solved), 3));
  const turn = turnUntil(cube.state, solved);
  if (turn === null) throw new LblUnsolvableError();
  cube.apply(turn);
}

/** Gộp các nước liên tiếp cùng mặt (U U → U2, U U' → bỏ). */
export function simplifyMoves(moves: readonly string[]): string[] {
  const out: { face: string; turns: number }[] = [];
  for (const move of moves) {
    const face = move[0]!;
    const turns = move.endsWith("'") ? 3 : move.endsWith("2") ? 2 : 1;
    const last = out[out.length - 1];
    if (last && last.face === face) {
      last.turns = (last.turns + turns) % 4;
      if (last.turns === 0) out.pop();
    } else out.push({ face, turns });
  }
  return out.map(({ face, turns }) => (turns === 1 ? face : turns === 2 ? `${face}2` : `${face}'`));
}

/**
 * Giải trạng thái 54 sticker (hướng ban đầu, tầng 1 là mặt U). Trả về lời giải đã gồm hai `x2`
 * đầu và cuối, chia theo giai đoạn.
 */
export function solveBeginner(facelets: string): LblSolution {
  if (facelets.length !== 54) throw new LblUnsolvableError();
  if (facelets === SOLVED_FAST_STATE) return { moves: [], phases: [] };
  // Sau x2 các tâm đổi chỗ (U↔D, F↔B); đổi tên lại sticker để tâm vẫn nằm đúng mặt như khối đã giải.
  const swap: Record<string, string> = { U: "D", D: "U", F: "B", B: "F", R: "R", L: "L" };
  const flipped = [...applyFastMoves(facelets, "x2")].map(letter => swap[letter]!).join("");
  const cube = new Cube(flipped);
  const phases: LblPhase[] = [{ name: "lblFlip", moves: ["x2"] }];
  const stages: ReadonlyArray<[string, (cube: Cube) => void]> = [
    ["lblDaisy", solveDaisy],
    ["lblCross", solveCross],
    ["lblCorners", solveCorners],
    ["lblMiddle", solveMiddle],
    ["lblTopCross", solveTopCross],
    ["lblTopOrient", solveTopOrient],
    ["lblTopCorners", solveTopCorners],
    ["lblTopEdges", solveTopEdges],
  ];
  for (const [name, run] of stages) {
    cube.moves = [];
    run(cube);
    phases.push({ name, moves: simplifyMoves(cube.moves) });
  }
  phases.push({ name: "lblFlipBack", moves: ["x2"] });
  const kept = phases.filter(phase => phase.moves.length > 0);
  const moves = kept.flatMap(phase => phase.moves);
  if (applyFastMoves(facelets, moves.join(" ")) !== SOLVED_FAST_STATE) throw new LblUnsolvableError();
  return { moves, phases: kept };
}
