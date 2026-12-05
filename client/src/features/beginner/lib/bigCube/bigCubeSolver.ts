import { nxnMovePerm, nxnSolvedState, parseNxnMoves } from "@/lib/nxnCube";
import type { LblPhase } from "../lblSolver";
import { simplifyTokens, threeByThreeParity } from "../fourByFourReduction";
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
 * Reduction, Yau và Hoya cho khối 5×5, 6×6 và 7×7 trên mô hình tổng quát `bigCubeModel`. Mọi bước dùng 3-cycle
 * thuần theo orbit (tâm, wing, cạnh giữa) nên các mảnh đã xong không bị phá:
 *
 * - Tâm: gán mỗi màu về mặt của nó (các mảnh cùng màu như nhau nên chọn cách gán chẵn).
 * - Cạnh chữ thập (Yau, Hoya): các wing (và cạnh giữa của khối lẻ) về đúng chỗ, rồi lật cạnh giữa nếu sai hướng.
 * - Ghép cạnh khối lẻ: giữ nguyên cạnh giữa, đưa các wing đúng màu vào cạnh đó. 6×6 không có cạnh giữa nên chọn
 *   cách gán cặp màu cho từng cạnh (`evenPairingHomes`) sao cho khối 3×3 cuối hợp lệ.
 * - Parity: nếu hoán vị wing lẻ hay không chọn được cách gán hợp lệ thì xoay một lớp trong (2R, 3R) trước.
 * - Cuối cùng giải như 3×3 bằng CFOP (Rust/WASM) rồi đổi nước sang N×N.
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
  /** Các orbit wing (5×5 một orbit, 6×6 và 7×7 hai orbit). */
  wings: Orbit[];
  /** Cạnh giữa (chỉ khối lẻ). */
  midge: Orbit | null;
  /** Các orbit tâm di động. */
  centers: Orbit[];
};

export function kitFor(n: number): Kit {
  if (n < 5 || n > 7) throw new BigCubeUnsolvableError(`Chưa hỗ trợ ${n}×${n}`);
  const model = getCubeModel(n);
  const by = (...labels: string[]) => labels.map(label => model.orbitByLabel(label));
  if (n === 5)
    return {
      n,
      model,
      corner: model.corner,
      wings: by("wing2"),
      midge: model.orbitByLabel("midge"),
      centers: by("center:2,2", "center:0,2"),
    };
  if (n === 7)
    return {
      n,
      model,
      corner: model.corner,
      wings: by("wing4", "wing2"),
      midge: model.orbitByLabel("midge"),
      centers: by("center:4,4", "center:2,2", "center:0,4", "center:0,2", "center:2,4", "center:2,4#2"),
    };
  return {
    n,
    model,
    corner: model.corner,
    wings: by("wing1", "wing3"),
    midge: null,
    centers: by("center:1,1", "center:3,3", "center:1,3", "center:1,3#2"),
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
function pairingHome(kit: Kit, wing: Orbit, state: CubeState): number[] {
  const { model, midge } = kit;
  if (!midge) throw new BigCubeUnsolvableError();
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

/** Ký hiệu cạnh theo cặp mặt: khoá "ab" với a < b. */
const slotKey = (a: number, b: number) => (a < b ? `${a}${b}` : `${b}${a}`);

type Sigma = Map<string, [number, number]>;

/**
 * Khối chẵn không có cạnh giữa nên cặp màu của từng cạnh được chọn tự do. Chọn `sigma`: với cạnh có hai mặt a < b,
 * `sigma[khoá] = [màu trên mặt a, màu trên mặt b]`. Điều kiện: hoán vị mỗi orbit wing chẵn (làm được bằng 3-cycle)
 * và khối 3×3 sau đó hợp lệ (không lật lẻ, hoán vị cạnh cùng tính chẵn lẻ với góc). Đổi cạnh cho nhau chỉ đổi
 * parity hoán vị cạnh; lật một cạnh đổi cả parity wing lẫn số cạnh lật. Mỗi cạnh `locked` (chữ thập) giữ màu gốc.
 * Trả về hoán vị đưa wing hiện có về đúng chỗ cho từng orbit wing, ưu tiên cách có nhiều wing sẵn đúng nhất.
 */
function evenPairingHomes(kit: Kit, state: CubeState, lockedSides: readonly number[]): number[][] {
  const { model, wings, n } = kit;
  const faceOf = (sticker: number) => model.faceOf(sticker);
  const identityAt = wings.map(orbit => pieceHomes(model, orbit, state));
  const identityOf = wings.map(
    orbit => new Map(orbit.edgeOrder.map(([a, b], id) => [`${faceOf(a)}${faceOf(b)}`, id] as const))
  );
  const slotOfPosition = wings.map(orbit => orbit.pieces.map((_, id) => faceSetKey(kit, orbit, id)));
  const keys = [...new Set(slotOfPosition[0]!)].sort();
  const lowFace = (key: string) => Number(key[0]);
  const lockedKeys = new Set(lockedSides.map(side => slotKey(D, side)));
  const free = keys.filter(key => !lockedKeys.has(key));
  const positions = new Map(
    keys.map(key => [
      key,
      wings.flatMap((orbit, index) =>
        slotOfPosition[index]!.flatMap((slot, id) => (slot === key ? [{ orbit: index, id }] : []))
      ),
    ])
  );

  /** Wing cần có ở vị trí (orbit, id) của cạnh `key` khi cạnh mang màu `colors`. */
  const wanted = (key: string, orbit: number, id: number, colors: readonly [number, number]) => {
    const [a, b] = wings[orbit]!.edgeOrder[id]!;
    const low = lowFace(key);
    const colorOn = (face: number) => (face === low ? colors[0] : colors[1]);
    return identityOf[orbit]!.get(`${colorOn(faceOf(a))}${colorOn(faceOf(b))}`)!;
  };
  const placedAt = (key: string, colors: readonly [number, number]) =>
    positions.get(key)!.filter(({ orbit, id }) => wanted(key, orbit, id, colors) === identityAt[orbit]![id]).length;

  const base: Sigma = new Map();
  for (const key of keys) if (lockedKeys.has(key)) base.set(key, [Number(key[0]), Number(key[1])]);
  // Gán tham lam: cặp màu (có thứ tự) cho cạnh sao cho nhiều wing sẵn đúng nhất.
  const options = free.flatMap(slot =>
    free.flatMap(pair =>
      ([[Number(pair[0]), Number(pair[1])], [Number(pair[1]), Number(pair[0])]] as [number, number][]).map(colors => ({
        slot,
        pair,
        colors,
        score: placedAt(slot, colors),
      }))
    )
  );
  options.sort((x, y) => y.score - x.score);
  const slotUsed = new Set<string>();
  const pairUsed = new Set<string>();
  for (const option of options) {
    if (slotUsed.has(option.slot) || pairUsed.has(option.pair)) continue;
    slotUsed.add(option.slot);
    pairUsed.add(option.pair);
    base.set(option.slot, option.colors);
  }

  const homesOf = (sigma: Sigma) =>
    wings.map((orbit, index) => {
      const required = orbit.pieces.map((_, id) => wanted(slotOfPosition[index]![id]!, index, id, sigma.get(slotOfPosition[index]![id]!)!));
      const where = new Map(required.map((identity, position) => [identity, position]));
      return identityAt[index]!.map(identity => where.get(identity)!);
    });
  const threeByThree = (sigma: Sigma) => {
    const half = n - 1;
    let out = "";
    for (let face = 0; face < 6; face += 1)
      for (let row = 0; row < 3; row += 1)
        for (let col = 0; col < 3; col += 1) {
          const at = (index: number) => (index === 0 ? 0 : index === 2 ? half : 1);
          const sticker = face * n * n + at(row) * n + at(col);
          const corner = row !== 1 && col !== 1;
          if (corner) out += FACE_LETTERS[state[sticker]!];
          else if (row === 1 && col === 1) out += FACE_LETTERS[face];
          else {
            const orbit = wings.findIndex(item => model.orbits[model.orbitOf[sticker]!] === item);
            const key = slotOfPosition[orbit]![model.idOf[sticker]!]!;
            out += FACE_LETTERS[sigma.get(key)![face === lowFace(key) ? 0 : 1]!];
          }
        }
    return out;
  };
  const evaluate = (sigma: Sigma) => {
    const homes = homesOf(sigma);
    const signs = homes.map(home => permutationSign(home));
    if (signs.some(Boolean)) return null;
    const parity = threeByThreeParity(threeByThree(sigma));
    if (parity.oll || parity.pll) return null;
    return { homes, placed: keys.reduce((sum, key) => sum + placedAt(key, sigma.get(key)!), 0) };
  };

  const flip = (sigma: Sigma, key: string): Sigma => {
    const next = new Map(sigma);
    const [x, y] = sigma.get(key)!;
    next.set(key, [y, x]);
    return next;
  };
  const swap = (sigma: Sigma, a: string, b: string): Sigma => {
    const next = new Map(sigma);
    next.set(a, sigma.get(b)!);
    next.set(b, sigma.get(a)!);
    return next;
  };
  const candidates: Sigma[] = [base];
  for (const a of free) candidates.push(flip(base, a));
  for (let i = 0; i < free.length; i += 1)
    for (let j = i + 1; j < free.length; j += 1) candidates.push(swap(base, free[i]!, free[j]!));
  for (const a of free)
    for (let i = 0; i < free.length; i += 1)
      for (let j = i + 1; j < free.length; j += 1) candidates.push(swap(flip(base, a), free[i]!, free[j]!));
  let best: ReturnType<typeof evaluate> = null;
  for (const sigma of candidates) {
    const result = evaluate(sigma);
    if (result && (!best || result.placed > best.placed)) best = result;
  }
  if (!best) throw new BigCubeParityError("wing");
  return best.homes;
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
    for (const orbit of this.kit.centers)
      moves.push(...this.execute(orbit, centerHome(this.kit, orbit, this.state, faces)));
    this.phases.push({ name, moves: simplifyTokens(moves) });
  }

  /** Cạnh chữ thập ở các cạnh D–`sides`: wing (và cạnh giữa của khối lẻ) đúng chỗ, cạnh giữa đúng hướng. */
  cross(sides: readonly number[], preserved: readonly number[], name: string) {
    const { kit } = this;
    const crossIds = (orbit: Orbit, list: readonly number[]) => list.flatMap(side => edgeIds(kit, orbit, D, side));
    const moves: string[] = [];
    const goalFor = (orbit: Orbit, goals: number[], keep: Set<number>) =>
      exactHome(
        pieceHomes(kit.model, orbit, this.state),
        [...goals, ...keep],
        id => !keep.has(id),
        orbit.label
      );
    const { midge } = kit;
    const midgeGoals = midge ? crossIds(midge, sides) : [];
    const midgeKeep = new Set(midge ? crossIds(midge, preserved) : []);
    if (midge) moves.push(...this.execute(midge, goalFor(midge, midgeGoals, midgeKeep)));
    for (const wing of kit.wings)
      moves.push(...this.execute(wing, goalFor(wing, crossIds(wing, sides), new Set(crossIds(wing, preserved)))));
    if (midge) {
      const flips = fixOrientation(kit.n, midge, this.state, {
        only: new Set([...midgeGoals, ...midgeKeep]),
        avoid: new Set([...midgeGoals, ...midgeKeep]),
      });
      this.state = flips.state;
      moves.push(...flips.moves);
    }
    this.phases.push({ name, moves: simplifyTokens(moves) });
  }

  /**
   * Ghép các cạnh còn lại. Khối lẻ: giữ cạnh giữa, đưa wing đúng màu vào. Khối chẵn: chọn cặp màu cho từng cạnh
   * (trừ các cạnh chữ thập `lockedSides`) rồi đưa wing vào.
   */
  edges(name: string, lockedSides: readonly number[] = []) {
    const { kit } = this;
    const moves: string[] = [];
    if (kit.midge) for (const wing of kit.wings) moves.push(...this.execute(wing, pairingHome(kit, wing, this.state)));
    else {
      const homes = evenPairingHomes(kit, this.state, lockedSides);
      kit.wings.forEach((wing, index) => moves.push(...this.execute(wing, homes[index]!)));
    }
    this.phases.push({ name, moves: simplifyTokens(moves) });
  }
}

/** Trạng thái 54 nhãn dán của khối 3×3 tương ứng khi tâm và cạnh đã ghép. */
export function reduceBigToThreeByThree(n: number, state: CubeState): string {
  // Hàng/cột 0 và 2 của 3×3 là hàng/cột đầu và cuối; hàng/cột giữa là chính giữa (khối lẻ) hoặc hàng thứ hai (khối chẵn).
  const at = (index: number) => (index === 0 ? 0 : index === 2 ? n - 1 : n % 2 ? (n - 1) / 2 : 1);
  let out = "";
  for (let face = 0; face < 6; face += 1)
    for (let row = 0; row < 3; row += 1)
      for (let col = 0; col < 3; col += 1) out += FACE_LETTERS[state[face * n * n + at(row) * n + at(col)]!];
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

// `Map` thay cho object và kiểm tra `typeof` trước khi gọi: tên phương pháp đi qua `postMessage` của worker, tra trong
// object có thể gọi nhầm hàm của prototype (CodeQL js/unvalidated-dynamic-method-call).
const PLANS = new Map<BigCubeMethod, Plan>([
  [
    "red",
    run => {
      run.centers([U, R, F, D, L, B], "redCenters");
      run.edges("redEdges");
    },
  ],
  [
    "yau",
    run => {
      run.centers([D, U], "yauCenters2");
      run.cross([F, R, L], [], "yauCross3");
      run.centers([D, U, F, B, R, L], "yauCenters4");
      run.cross([B], [F, R, L], "yauCross4");
      run.edges("yauEdges", [F, R, L, B]);
    },
  ],
  [
    "hoya",
    run => {
      run.centers([R, L, D, B], "hoyaCenters4");
      run.cross([F, R, L, B], [], "hoyaCross");
      run.centers([R, L, D, B, U, F], "hoyaCenters2");
      run.edges("hoyaEdges", [F, R, L, B]);
    },
  ],
]);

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
  // Khối lẻ: cạnh giữa và góc phải cùng tính chẵn lẻ thì khối 3×3 cuối mới hợp lệ.
  if (kit.midge) {
    const cornerSign = permutationSign(pieceHomes(model, kit.corner, run.state));
    const midgeSign = permutationSign(pieceHomes(model, kit.midge, run.state));
    if (cornerSign !== midgeSign) throw new BigCubeParityError("midge");
  }
  const plan = PLANS.get(method);
  if (typeof plan === "function") plan(run);
  else throw new Error(`Phương pháp không hợp lệ: ${String(method)}`);
  const reduced = reduceBigToThreeByThree(n, run.state);
  const three: ThreeByThreeSolution = await solveThreeByThree(reduced, threeSolver);
  const finalState = model.apply(run.state, three.moves);
  if (!finalState.every((color, sticker) => color === model.faceOf(sticker))) throw new BigCubeUnsolvableError();
  return { moves: [], phases: [...run.phases, ...three.phases] };
}

/** Giải một trạng thái 5×5, 6×6 hoặc 7×7 (150, 216 hay 294 nhãn dán) bằng Reduction, Yau hoặc Hoya. */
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

