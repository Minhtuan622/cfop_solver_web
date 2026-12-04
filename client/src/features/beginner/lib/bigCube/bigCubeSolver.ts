import { nxnMovePerm, nxnSolvedState, parseNxnMoves } from "@/lib/nxnCube";
import type { LblPhase } from "../lblSolver";
import { simplifyTokens } from "../fourByFourReduction";
import {
  mapCfopPhases,
  solveThreeByThree,
  type ThreeByThreeSolution,
  type ThreeByThreeSolver,
} from "../fourByFourYauHoya";
import {
  BigCubeParityError,
  BigCubeUnsolvableError,
  fixOrientation,
  permutationSign,
  runPlan,
} from "./bigCubeOps";
import {
  FACE_LETTERS,
  getCubeModel,
  pieceHomes,
  rotationToFixedCenters,
  type CubeModel,
  type CubeState,
  type Orbit,
} from "./bigCubeModel";

/**
 * Reduction, Yau và Hoya cho khối 5×5 trên mô hình tổng quát `bigCubeModel`. Mọi bước dùng 3-cycle thuần
 * theo orbit (X-center, T-center, wing, cạnh giữa) nên các mảnh đã xong không bị phá:
 *
 * - Tâm: gán mỗi màu về mặt của nó (4 mảnh cùng màu như nhau nên chọn cách gán chẵn).
 * - Cạnh chữ thập (Yau, Hoya): cạnh giữa và hai wing về đúng chỗ, rồi lật cạnh giữa nếu sai hướng.
 * - Ghép cạnh: giữ nguyên cạnh giữa, đưa hai wing đúng màu vào cạnh đó.
 * - Parity: nếu hoán vị wing lẻ hay cạnh giữa lệch tính chẵn lẻ với góc thì xoay một lớp trong (2R, 3R) trước.
 * - Cuối cùng giải như 3×3 bằng CFOP (Rust/WASM) rồi đổi nước sang 5×5.
 */

export type BigCubeMethod = "red" | "yau" | "hoya";

export const BIG_RED_PHASE_NAMES = ["redRotate", "bigParity", "redCenters", "redEdges"] as const;
export type BigCubeSolution = { moves: string[]; phases: LblPhase[] };

const U = 0;
const R = 1;
const F = 2;
const D = 3;
const L = 4;
const B = 5;

export type Kit = {
  n: number;
  model: CubeModel;
  corner: Orbit;
  wing: Orbit;
  midge: Orbit;
  xCenter: Orbit;
  tCenter: Orbit;
};

export function kitFor(n: number): Kit {
  if (n !== 5) throw new BigCubeUnsolvableError(`Chưa hỗ trợ ${n}×${n}`);
  const model = getCubeModel(n);
  return {
    n,
    model,
    corner: model.corner,
    wing: model.orbitByLabel("wing2"),
    midge: model.orbitByLabel("midge"),
    xCenter: model.orbitByLabel("center:2,2"),
    tCenter: model.orbitByLabel("center:0,2"),
  };
}

const faceSetKey = (kit: Kit, orbit: Orbit, id: number) =>
  orbit.pieces[id]!.map(sticker => kit.model.faceOf(sticker)).sort().join("");

/** Vị trí của orbit nằm ở cạnh giữa hai mặt `a` và `b`. */
const edgeIds = (kit: Kit, orbit: Orbit, a: number, b: number) =>
  orbit.pieces.map((_, id) => id).filter(id => faceSetKey(kit, orbit, id) === [a, b].sort().join(""));

// --- Hoán vị mục tiêu -----------------------------------------------------------------------------------------

/** Có thể đổi chỗ hai mảnh `p`, `q` (đã đứng yên) để đổi tính chẵn lẻ của hoán vị. */
function fixFreeParity(home: number[], movable: (id: number) => boolean, label: string): void {
  if (permutationSign(home) === 0) return;
  const free = home.map((value, id) => (value === id && movable(id) ? id : -1)).filter(id => id >= 0);
  if (free.length < 2) throw new BigCubeParityError(label);
  const [p, q] = [free[0]!, free[1]!];
  home[p] = q;
  home[q] = p;
}

/** Mục tiêu cho tâm của các mặt `faces`; mọi mảnh cùng màu như nhau nên gán chẵn. */
export function centerHome(kit: Kit, orbit: Orbit, state: CubeState, faces: readonly number[]): number[] {
  const total = orbit.pieces.length;
  const faceOfId = (id: number) => kit.model.faceOf(orbit.pieces[id]![0]!);
  const colorOf = (id: number) => state[orbit.pieces[id]![0]!]!;
  const goals = new Set(Array.from({ length: total }, (_, id) => id).filter(id => faces.includes(faceOfId(id))));
  const wrong = [...goals].filter(id => colorOf(id) !== faceOfId(id));
  const wrongSet = new Set(wrong);
  const home = Array.from({ length: total }, (_, id) => id);
  const sources = new Set<number>();
  for (const face of faces) {
    const need = wrong.filter(id => faceOfId(id) === face);
    const candidates = Array.from({ length: total }, (_, id) => id)
      .filter(id => colorOf(id) === face && !(goals.has(id) && !wrongSet.has(id)))
      .sort((a, b) => Number(wrongSet.has(b)) - Number(wrongSet.has(a)));
    need.forEach((goal, index) => {
      const source = candidates[index];
      if (source === undefined) throw new BigCubeUnsolvableError("Thiếu mảnh tâm");
      home[source] = goal;
      sources.add(source);
    });
  }
  const displaced = wrong.filter(id => !sources.has(id));
  const vacated = [...sources].filter(id => !wrongSet.has(id));
  displaced.forEach((id, index) => (home[id] = vacated[index]!));
  if (permutationSign(home) === 1) {
    let pair: [number, number] | null = null;
    for (let a = 0; a < total && !pair; a += 1)
      for (let b = a + 1; b < total; b += 1)
        if (colorOf(a) === colorOf(b) && home[a] !== a && home[b] !== b) {
          pair = [a, b];
          break;
        }
    if (!pair)
      for (let a = 0; a < total && !pair; a += 1)
        for (let b = a + 1; b < total; b += 1)
          if (colorOf(a) === colorOf(b)) {
            pair = [a, b];
            break;
          }
    if (!pair) throw new BigCubeUnsolvableError("Không đổi được chẵn lẻ tâm");
    [home[pair[0]], home[pair[1]]] = [home[pair[1]]!, home[pair[0]]!];
  }
  return home;
}

/** Mục tiêu cho các mảnh có danh tính riêng: mảnh `g` phải về vị trí `g`. Mảnh bị đẩy ra về chỗ trống. */
function exactHome(
  identityAt: readonly number[],
  goals: readonly number[],
  movable: (id: number) => boolean,
  label: string
): number[] {
  const total = identityAt.length;
  const home = Array.from({ length: total }, (_, id) => id);
  const goalSet = new Set(goals);
  const sources = new Set<number>();
  const wrong = goals.filter(goal => identityAt[goal] !== goal);
  for (const goal of wrong) {
    const source = identityAt.indexOf(goal);
    home[source] = goal;
    sources.add(source);
  }
  const displaced = wrong.filter(goal => !sources.has(goal));
  const vacated = [...sources].filter(id => !goalSet.has(id) || !wrong.includes(id));
  displaced.forEach((id, index) => (home[id] = vacated[index]!));
  if (permutationSign(home) === 1) {
    // Đổi đích của hai mảnh bị đẩy ra nếu có, không thì đổi chỗ hai mảnh tự do.
    if (displaced.length >= 2) [home[displaced[0]!], home[displaced[1]!]] = [home[displaced[1]!]!, home[displaced[0]!]!];
    else fixFreeParity(home, id => movable(id) && !goalSet.has(id), label);
  }
  return home;
}

/** Wing cần có ở từng vị trí để ghép với cạnh giữa hiện tại; trả về hoán vị đưa wing hiện có về đó. */
function pairingHome(kit: Kit, state: CubeState): number[] {
  const { model, wing, midge } = kit;
  const identityAt = pieceHomes(model, wing, state);
  const required = wing.pieces.map((_, id) => {
    const faces = faceSetKey(kit, wing, id);
    const slot = midge.pieces.findIndex((_, m) => faceSetKey(kit, midge, m) === faces);
    const colorOnFace = (face: number) => {
      const sticker = midge.pieces[slot]!.find(item => model.faceOf(item) === face)!;
      return state[sticker]!;
    };
    const [a, b] = wing.edgeOrder[id]!;
    const wanted = [colorOnFace(model.faceOf(a)), colorOnFace(model.faceOf(b))];
    const identity = wing.edgeOrder.findIndex(([x, y]) => model.faceOf(x) === wanted[0] && model.faceOf(y) === wanted[1]);
    if (identity < 0) throw new BigCubeUnsolvableError("Cạnh giữa không hợp lệ");
    return identity;
  });
  const where = new Map(required.map((identity, position) => [identity, position]));
  if (where.size !== required.length) throw new BigCubeUnsolvableError("Hai cạnh trùng nhau");
  const home = identityAt.map(identity => where.get(identity)!);
  if (permutationSign(home) === 1) throw new BigCubeParityError("wing");
  return home;
}

// --- Bộ giải ----------------------------------------------------------------------------------------------------------

class Run {
  state: CubeState;
  phases: LblPhase[] = [];
  constructor(
    readonly kit: Kit,
    state: CubeState
  ) {
    this.state = state;
  }

  private execute(orbit: Orbit, home: number[]): string[] {
    if (home.every((value, id) => value === id)) return [];
    const result = runPlan(this.kit.n, orbit, this.state, home, -1);
    this.state = result.state;
    return result.moves;
  }

  centers(faces: readonly number[], name: string) {
    const moves: string[] = [];
    for (const orbit of [this.kit.xCenter, this.kit.tCenter])
      moves.push(...this.execute(orbit, centerHome(this.kit, orbit, this.state, faces)));
    this.phases.push({ name, moves: simplifyTokens(moves) });
  }

  /** Cạnh chữ thập ở các cạnh D–`sides`: cạnh giữa và hai wing đúng chỗ, cạnh giữa đúng hướng. */
  cross(sides: readonly number[], preserved: readonly number[], name: string) {
    const { kit } = this;
    const crossIds = (orbit: Orbit, list: readonly number[]) => list.flatMap(side => edgeIds(kit, orbit, D, side));
    const moves: string[] = [];
    const midgeGoals = crossIds(kit.midge, sides);
    const midgeKeep = new Set(crossIds(kit.midge, preserved));
    const wingGoals = crossIds(kit.wing, sides);
    const wingKeep = new Set(crossIds(kit.wing, preserved));
    const goalFor = (orbit: Orbit, goals: number[], keep: Set<number>) =>
      exactHome(
        pieceHomes(kit.model, orbit, this.state),
        [...goals, ...keep],
        id => !keep.has(id),
        orbit.label
      );
    moves.push(...this.execute(kit.midge, goalFor(kit.midge, midgeGoals, midgeKeep)));
    moves.push(...this.execute(kit.wing, goalFor(kit.wing, wingGoals, wingKeep)));
    const flips = fixOrientation(kit.n, kit.midge, this.state, {
      only: new Set([...midgeGoals, ...midgeKeep]),
      avoid: new Set([...midgeGoals, ...midgeKeep]),
    });
    this.state = flips.state;
    moves.push(...flips.moves);
    this.phases.push({ name, moves: simplifyTokens(moves) });
  }

  /** Ghép các cạnh còn lại: giữ cạnh giữa, đưa hai wing đúng màu vào. */
  edges(name: string) {
    this.phases.push({ name, moves: simplifyTokens(this.execute(this.kit.wing, pairingHome(this.kit, this.state))) });
  }
}

/** Trạng thái 54 nhãn dán của khối 3×3 tương ứng khi tâm và cạnh đã ghép. */
export function reduceBigToThreeByThree(n: number, state: CubeState): string {
  const half = (n - 1) / 2;
  let out = "";
  for (let face = 0; face < 6; face += 1)
    for (let row = 0; row < 3; row += 1)
      for (let col = 0; col < 3; col += 1) out += FACE_LETTERS[state[face * n * n + row * half * n + col * half]!];
  return out;
}

/**
 * Đổi nước đi 3×3 sang N×N (N lẻ). Mặt và xoay cả khối giữ nguyên; lớp giữa `M` của 3×3 là mọi lớp trong của N×N
 * quay như R'; `r` = R + M' và `l` = L + M.
 */
export function threeByThreeToBigMoves(n: number, tokens: readonly string[]): string[] {
  const inner = Array.from({ length: n - 2 }, (_, index) => `${index + 2}R`);
  const out: string[] = [];
  for (const token of tokens) {
    const base = token[0]!;
    const suffix = token.slice(1);
    const withSuffix = (move: string, turn: string) => {
      const sign = suffix === "2" ? "2" : (suffix === "'") === (turn === "'") ? "" : "'";
      return `${move}${sign}`;
    };
    if (base === "M") out.push(...inner.map(move => withSuffix(move, "'")));
    else if (base === "r") out.push(withSuffix("R", ""), ...inner.map(move => withSuffix(move, "")));
    else if (base === "l") out.push(withSuffix("L", ""), ...inner.map(move => withSuffix(move, "'")));
    else out.push(token);
  }
  return out;
}

export function bigCfopSolver(n: number): ThreeByThreeSolver {
  return async facelets => {
    const { solveInBrowser } = await import("@/lib/solverRuntime");
    const result = await solveInBrowser("state", facelets, "D", "cross", {}, "oll_pll");
    const phases = mapCfopPhases(result.phases).map(phase => ({
      ...phase,
      moves: threeByThreeToBigMoves(n, phase.moves),
    }));
    return { moves: phases.flatMap(phase => phase.moves), phases };
  };
}

const PARITY_PREFIXES: string[][] = [[], ["2R"], ["3R"], ["2R", "3R"]];

type Plan = (run: Run) => void;

const PLANS: Record<BigCubeMethod, Plan> = {
  red: run => {
    run.centers([U, R, F, D, L, B], "redCenters");
    run.edges("redEdges");
  },
  yau: run => {
    run.centers([D, U], "yauCenters2");
    run.cross([F, R, L], [], "yauCross3");
    run.centers([D, U, F, B, R, L], "yauCenters4");
    run.cross([B], [F, R, L], "yauCross4");
    run.edges("yauEdges");
  },
  hoya: run => {
    run.centers([R, L, D, B], "hoyaCenters4");
    run.cross([F, R, L, B], [], "hoyaCross");
    run.centers([R, L, D, B, U, F], "hoyaCenters2");
    run.edges("hoyaEdges");
  },
};

async function attempt(
  kit: Kit,
  method: BigCubeMethod,
  start: CubeState,
  prefix: readonly string[],
  threeSolver: ThreeByThreeSolver
): Promise<BigCubeSolution> {
  const { model, n } = kit;
  const run = new Run(kit, model.apply(start, prefix));
  if (prefix.length) run.phases.push({ name: "bigParity", moves: [...prefix] });
  // Cạnh giữa và góc phải cùng tính chẵn lẻ thì khối 3×3 cuối mới hợp lệ.
  const cornerSign = permutationSign(pieceHomes(model, kit.corner, run.state));
  const midgeSign = permutationSign(pieceHomes(model, kit.midge, run.state));
  if (cornerSign !== midgeSign) throw new BigCubeParityError("midge");
  PLANS[method](run);
  const reduced = reduceBigToThreeByThree(n, run.state);
  const three: ThreeByThreeSolution = await solveThreeByThree(reduced, threeSolver);
  const finalState = model.apply(run.state, three.moves);
  if (!finalState.every((color, sticker) => color === model.faceOf(sticker))) throw new BigCubeUnsolvableError();
  return { moves: [], phases: [...run.phases, ...three.phases] };
}

/** Giải một trạng thái 5×5 (150 nhãn dán) bằng Reduction, Yau hoặc Hoya. */
export async function solveBigCubeMethod(
  n: number,
  method: BigCubeMethod,
  facelets: string,
  threeSolver: ThreeByThreeSolver = bigCfopSolver(n)
): Promise<BigCubeSolution> {
  const kit = kitFor(n);
  if (facelets.length !== kit.model.size) throw new BigCubeUnsolvableError();
  const raw = Uint8Array.from(facelets, letter => FACE_LETTERS.indexOf(letter));
  if (raw.some(color => color < 0)) throw new BigCubeUnsolvableError();
  const rotation = rotationToFixedCenters(kit.model, raw);
  const start = kit.model.apply(raw, rotation);
  let lastError: unknown = null;
  for (const prefix of PARITY_PREFIXES) {
    try {
      const solution = await attempt(kit, method, start, prefix, threeSolver);
      const phases: LblPhase[] = [{ name: "redRotate", moves: rotation }, ...solution.phases].filter(
        phase => phase.moves.length > 0
      );
      return { moves: phases.flatMap(phase => phase.moves), phases };
    } catch (error) {
      if (!(error instanceof BigCubeUnsolvableError)) throw error;
      lastError = error;
    }
  }
  throw lastError instanceof Error ? lastError : new BigCubeUnsolvableError();
}

export async function solveBigCubeMethodScramble(
  n: number,
  method: BigCubeMethod,
  scramble: string,
  threeSolver?: ThreeByThreeSolver
): Promise<BigCubeSolution> {
  const tokens = parseNxnMoves(scramble);
  if (!tokens.length) throw new Error("empty");
  const kit = kitFor(n);
  let state: CubeState = Uint8Array.from(nxnSolvedState(n), letter => FACE_LETTERS.indexOf(letter));
  for (const token of tokens) {
    if (!nxnMovePerm(n, token)) throw new Error(`Nước đi không hợp lệ: ${token}`);
    state = kit.model.apply(state, [token]);
  }
  return solveBigCubeMethod(n, method, Array.from(state, color => FACE_LETTERS[color]).join(""), threeSolver);
}

