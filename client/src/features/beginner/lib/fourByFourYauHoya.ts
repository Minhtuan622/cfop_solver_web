import { nxnMovePerm, nxnSolvedState, parseNxnMoves } from "@/lib/nxnCube";
import {
  CENTER_STICKERS,
  CENTER_TARGET,
  FourByFourScrambleError,
  FourByFourUnsolvableError,
  N,
  SIZE,
  SLOT_LIST,
  WING_PARTNER,
  applyPerm,
  applyTokens,
  fromState,
  getCycleBases,
  getParityMacros,
  getPureCenterCycles,
  keepsStickers,
  pairCount,
  pairEdges,
  reduceToThreeByThree,
  rotationToAnchor,
  setupFor,
  simplifyTokens,
  solveCenters,
  invertTokens,
  threeByThreeParity,
  toState,
  type State,
} from "./fourByFourReduction";
import { solveBeginner, type LblPhase } from "./lblSolver";

/**
 * Hai phương pháp 4×4 xây tiếp trên bộ giải Reduction (cùng mô hình nhãn dán `nxnCube`, cùng macro 3-cycle):
 *
 * - **Yau**: hai tâm đối diện → ba cạnh chữ thập → bốn tâm còn lại → cạnh chữ thập cuối → ghép tám cạnh còn lại.
 * - **Hoya**: bốn tâm đầu (chừa hai tâm kề nhau) → bốn cạnh chữ thập → hai tâm cuối → ghép tám cạnh còn lại.
 *
 * Điểm khác Reduction thường là chữ thập (mặt D) đã xong từ sớm và được giữ nguyên: mọi macro chỉ đổi chỗ ba mảnh
 * (đã bọc bởi chuỗi chuẩn bị T rồi hoàn nguyên T⁻¹), nên chỉ cần loại macro nào đổi vào nhãn dán cần giữ.
 * Sau khi ghép xong và xử lý parity, khối được giải như 3×3 bằng CFOP (chữ thập có sẵn nên bước cross rỗng).
 */

export type FourByFourMethod = "yau" | "hoya";

export const YAU_PHASE_NAMES = ["yauCenters2", "yauCross3", "yauCenters4", "yauCross4", "yauEdges"] as const;
export const HOYA_PHASE_NAMES = ["hoyaCenters4", "hoyaCross", "hoyaCenters2", "hoyaEdges"] as const;
export const CFOP_PHASE_NAMES = ["cfopCross", "cfopF2l", "cfopOll", "cfopPll"] as const;

export type ThreeByThreeSolution = { moves: string[]; phases: LblPhase[] };
/** Giải khối 3×3 (54 nhãn dán, thứ tự U R F D L B) đã reduce; cross ở mặt D. */
export type ThreeByThreeSolver = (facelets: string) => Promise<ThreeByThreeSolution>;

export type FourByFourMethodSolution = { moves: string[]; phases: LblPhase[] };

// Chỉ số mặt (thứ tự U R F D L B).
const U = 0;
const R = 1;
const F = 2;
const D = 3;
const L = 4;
const B = 5;

const CROSS_SLOT_ORDER = [F, R, L, B] as const; // DF, DR, DL, DB

type CrossTargets = { targets: [number, number][]; stickers: number[] };

/** Nhãn dán và màu đích của cạnh chữ thập (hai wing) ở khe D–`side`. */
function crossTargets(sides: readonly number[]): CrossTargets {
  const targets: [number, number][] = [];
  for (const side of sides) {
    const slot = SLOT_LIST.find(item => item.faces.includes(D) && item.faces.includes(side));
    if (!slot) throw new FourByFourUnsolvableError();
    for (const wing of [slot.a, slot.b]) {
      targets.push([wing.byFace.get(D)!, D], [wing.byFace.get(side)!, side]);
    }
  }
  return { targets, stickers: targets.map(([sticker]) => sticker) };
}

/** Mọi tâm của các mặt `faces` đã đúng màu. */
export function centersSolved(state: State, faces: readonly number[]): boolean {
  return CENTER_STICKERS.every(
    (sticker, index) => !faces.includes(CENTER_TARGET[index]!) || state[sticker] === CENTER_TARGET[index]
  );
}

/** Các cạnh chữ thập ở khe D–`sides` (mặc định cả bốn) đã đúng chỗ và đúng màu. */
export function crossSolved(state: State, sides: readonly number[] = CROSS_SLOT_ORDER): boolean {
  const { targets } = crossTargets(sides);
  return countCorrect(state, targets) === targets.length;
}

const countCorrect = (state: State, targets: readonly (readonly [number, number])[]) => {
  let count = 0;
  for (const [sticker, color] of targets) if (state[sticker] === color) count += 1;
  return count;
};

/**
 * Đặt các wing vào đúng chỗ bằng 3-cycle wing, không đụng nhãn dán trong `preserved`. Mỗi bước chọn macro làm
 * tăng nhiều nhất số nhãn dán đúng (hoà thì chọn chuỗi chuẩn bị ngắn hơn).
 */
function placeWings(
  state: State,
  moves: string[],
  targets: readonly (readonly [number, number])[],
  preserved: ReadonlySet<number>
): State {
  const bases = getCycleBases();
  if (!bases.length) throw new FourByFourUnsolvableError();
  let current = state;
  const sources = new Int16Array(6);
  const destinations = new Int16Array(6);
  const saved = new Uint8Array(6);
  for (let step = 0; step < 60; step += 1) {
    const have = countCorrect(current, targets);
    if (have === targets.length) return current;
    const work = Uint8Array.from(current);
    let best: { base: (typeof bases)[number]; key: number; score: number; cost: number } | null = null;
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
        if (sources.some(sticker => preserved.has(sticker))) continue;
        for (let i = 0; i < 6; i += 1) destinations[i] = sources[base.imageIndex[i]!]!;
        for (let i = 0; i < 6; i += 1) saved[i] = work[destinations[i]!]!;
        for (let i = 0; i < 6; i += 1) work[destinations[i]!] = current[sources[i]!]!;
        const score = countCorrect(work, targets);
        for (let i = 0; i < 6; i += 1) work[destinations[i]!] = saved[i]!;
        if (score <= have) continue;
        let cost = 0;
        for (let at = key; base.parent.get(at) !== -1; at = base.parent.get(at)!) cost += 1;
        if (!best || score > best.score || (score === best.score && cost < best.cost)) best = { base, key, score, cost };
      }
    }
    if (!best) throw new FourByFourUnsolvableError();
    const setup = setupFor(best.base, best.key);
    const tokens = simplifyTokens([...setup, ...best.base.tokens, ...invertTokens(setup)]);
    current = applyTokens(current, tokens);
    moves.push(...tokens);
  }
  throw new FourByFourUnsolvableError();
}

/** Sửa parity OLL/PLL bằng macro không đổi chữ thập (nếu có) và vẫn giữ mọi cạnh đã ghép. */
function fixParity(state: State, moves: string[], preserved: ReadonlySet<number>): State {
  let current = state;
  for (const kind of ["oll", "pll"] as const) {
    const before = threeByThreeParity(reduceToThreeByThree(current));
    if (!before[kind]) continue;
    const other = kind === "oll" ? "pll" : "oll";
    const fixes = (perm: Uint8Array) => {
      const next = applyPerm(current, perm);
      if (pairCount(next) !== 12) return false;
      const after = threeByThreeParity(reduceToThreeByThree(next));
      return !after[kind] && after[other] === before[other];
    };
    const macros = getParityMacros();
    const macro =
      macros.find(item => keepsStickers(item.perm, preserved) && fixes(item.perm)) ??
      macros.find(item => fixes(item.perm));
    if (!macro) throw new FourByFourUnsolvableError();
    current = applyPerm(current, macro.perm);
    moves.push(...macro.tokens);
  }
  return current;
}

export function mapCfopPhases(phases: readonly { name: string; moves: string[] }[]): LblPhase[] {
  const out: LblPhase[] = [];
  for (const phase of phases) {
    if (!phase.moves.length) continue;
    const name = phase.name === "cross" ? "cfopCross" : phase.name === "oll" ? "cfopOll" : phase.name === "pll" ? "cfopPll" : "cfopF2l";
    const last = out[out.length - 1];
    if (last && last.name === name) last.moves.push(...phase.moves);
    else out.push({ name, moves: [...phase.moves] });
  }
  return out;
}

/**
 * Đổi nước đi 3×3 sang 4×4. Mặt và xoay cả khối giữ nguyên; lớp giữa `M` của 3×3 là hai lớp trong của 4×4 (2R và
 * 3R) cùng quay như R'; `r` = R + M' (ba lớp phía R) và `l` = L + M (ba lớp phía L).
 */
export function threeByThreeToFourMoves(tokens: readonly string[]): string[] {
  const out: string[] = [];
  for (const token of tokens) {
    const base = token[0]!;
    const suffix = token.slice(1);
    const withSuffix = (move: string, turn: string) => {
      // `turn` là hướng cơ sở của lớp (rỗng hoặc '), kết hợp với hậu tố của token.
      const sign = suffix === "2" ? "2" : (suffix === "'") === (turn === "'") ? "" : "'";
      return `${move}${sign}`;
    };
    if (base === "M") out.push(withSuffix("2R", "'"), withSuffix("3R", "'"));
    else if (base === "r") out.push(withSuffix("R", ""), withSuffix("2R", ""), withSuffix("3R", ""));
    else if (base === "l") out.push(withSuffix("L", ""), withSuffix("2R", "'"), withSuffix("3R", "'"));
    else out.push(token);
  }
  return out;
}

/** CFOP của bộ giải Rust/WebAssembly, cross ở mặt D. */
export const cfopThreeByThree: ThreeByThreeSolver = async facelets => {
  const { solveInBrowser } = await import("@/lib/solverRuntime");
  const result = await solveInBrowser("state", facelets, "D", "cross", {}, "oll_pll");
  const phases = mapCfopPhases(result.phases).map(phase => ({
    ...phase,
    moves: threeByThreeToFourMoves(phase.moves),
  }));
  return { moves: phases.flatMap(phase => phase.moves), phases };
};

/** Khởi động bộ giải CFOP (dựng bảng tra ở lần giải đầu) trong lúc 4×4 còn đang ghép tâm và cạnh. */
async function warmCfop() {
  try {
    const { warmSolverInBrowser } = await import("@/lib/solverRuntime");
    await warmSolverInBrowser();
  } catch {
    /* không khởi động được thì lần giải đầu tự dựng bảng */
  }
}

/** Giải khối 3×3 cuối: CFOP, rơi về layer-by-layer nếu CFOP không chạy được. */
export async function solveThreeByThree(facelets: string, solver: ThreeByThreeSolver): Promise<ThreeByThreeSolution> {
  try {
    return await solver(facelets);
  } catch {
    const fallback = solveBeginner(facelets);
    return { moves: fallback.moves, phases: fallback.phases };
  }
}

/** Giải một trạng thái 4×4 (96 nhãn dán) bằng Yau hoặc Hoya. */
export async function solveFourByFourMethod(
  method: FourByFourMethod,
  facelets: string,
  threeSolver: ThreeByThreeSolver = cfopThreeByThree
): Promise<FourByFourMethodSolution> {
  if (facelets.length !== SIZE) throw new FourByFourUnsolvableError();
  if (threeSolver === cfopThreeByThree) void warmCfop();
  const start = toState(facelets);
  const phases: LblPhase[] = [];
  const rotation = rotationToAnchor(start);
  let state = applyTokens(start, rotation);
  phases.push({ name: "redRotate", moves: rotation });

  const pureCenters = getPureCenterCycles();
  const centers = (faces: readonly number[], solved: readonly number[], name: string) => {
    const moves: string[] = [];
    state = solveCenters(state, moves, { stages: faces, solved, cycles: pureCenters });
    phases.push({ name, moves: simplifyTokens(moves) });
  };
  const cross = (sides: readonly number[], preservedSides: readonly number[], name: string) => {
    const moves: string[] = [];
    const wanted = crossTargets(sides);
    const keep = new Set(crossTargets(preservedSides).stickers);
    state = placeWings(state, moves, wanted.targets, keep);
    phases.push({ name, moves: simplifyTokens(moves) });
  };

  if (method === "yau") {
    centers([D, U], [], "yauCenters2");
    cross(CROSS_SLOT_ORDER.slice(0, 3), [], "yauCross3");
    centers([F, B, R, L], [D, U], "yauCenters4");
    cross(CROSS_SLOT_ORDER, CROSS_SLOT_ORDER.slice(0, 3), "yauCross4");
  } else {
    centers([R, L, D, B], [], "hoyaCenters4");
    cross(CROSS_SLOT_ORDER, [], "hoyaCross");
    centers([U, F], [R, L, D, B], "hoyaCenters2");
  }

  const keep = new Set(crossTargets(CROSS_SLOT_ORDER).stickers);
  const edgeMoves: string[] = [];
  state = pairEdges(state, edgeMoves, keep);
  phases.push({ name: method === "yau" ? "yauEdges" : "hoyaEdges", moves: simplifyTokens(edgeMoves) });

  const parityMoves: string[] = [];
  state = fixParity(state, parityMoves, keep);
  phases.push({ name: "redParity", moves: parityMoves });

  const three = await solveThreeByThree(reduceToThreeByThree(state), threeSolver);
  phases.push(...three.phases);
  state = applyTokens(state, three.moves);
  if (fromState(state) !== nxnSolvedState(N)) throw new FourByFourUnsolvableError();

  const kept = phases.filter(phase => phase.moves.length > 0);
  return { moves: kept.flatMap(phase => phase.moves), phases: kept };
}

/** Giải một scramble 4×4 (ký hiệu WCA) bằng Yau hoặc Hoya. */
export async function solveFourByFourMethodScramble(
  method: FourByFourMethod,
  scramble: string,
  threeSolver?: ThreeByThreeSolver
): Promise<FourByFourMethodSolution> {
  const tokens = parseNxnMoves(scramble);
  if (!tokens.length) throw new FourByFourScrambleError();
  let state = toState(nxnSolvedState(N));
  for (const token of tokens) {
    const perm = nxnMovePerm(N, token);
    if (!perm) throw new FourByFourScrambleError(`Nước đi không hợp lệ: ${token}`);
    state = applyPerm(state, Uint8Array.from(perm));
  }
  return solveFourByFourMethod(method, fromState(state), threeSolver);
}
