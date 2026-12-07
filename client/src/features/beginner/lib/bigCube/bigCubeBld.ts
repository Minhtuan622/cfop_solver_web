import { nxnMovePerm, nxnSolvedState, parseNxnMoves } from "@/lib/nxnCube";
import { simplifyTokens } from "../fourByFourReduction";
import { BigCubeUnsolvableError, fixOrientation, permutationSign, runPlan } from "./bigCubeOps";
import { FACE_LETTERS, pieceHomes, rotationToFixedCenters, type CubeState, type Orbit } from "./bigCubeModel";
import { centerHome, kitFor, type Kit } from "./bigCubeSolver";

/**
 * 5×5, 6×6 và 7×7 BLD (bịt mắt): mỗi orbit có một mảnh đệm cố định; lần theo chu trình của mảnh đệm cho dãy đích
 * (memo) và mỗi cặp đích là một 3-cycle buffer → đích 1 → đích 2. Thứ tự 5×5: parity, wing, cạnh giữa (rồi lật),
 * góc (rồi xoắn), tâm X, tâm T. 6×6 không có cạnh giữa: parity, wing (hai orbit), góc (rồi xoắn), tâm (bốn orbit).
 * 7×7: parity, wing (hai orbit), cạnh giữa (rồi lật), góc (rồi xoắn), tâm (sáu orbit).
 * Parity: chọn tổ hợp R, 2R, 3R ít nước nhất làm mọi hoán vị (góc, cạnh giữa, wing) đều chẵn: R đổi tính chẵn lẻ
 * của góc (và cạnh giữa), 2R và 3R mỗi lớp đổi tính chẵn lẻ của đúng một orbit wing (5×5: 3R là lớp giữa, đổi
 * cạnh giữa).
 */

export type BigBldPhase = { name: string; moves: string[]; note?: string };
export type BigBldSolution = { moves: string[]; phases: BigBldPhase[] };

const PARITY_OPTIONS: string[][] = [[], ["R"], ["3R"], ["2R"], ["R", "3R"], ["R", "2R"], ["3R", "2R"], ["R", "3R", "2R"]];

/** Mảnh đệm: vị trí tên `name` nếu có, không thì vị trí đầu tiên. */
const bufferOf = (kit: Kit, orbit: Orbit, name: string) => {
  const id = orbit.pieces.findIndex((_, index) => kit.model.name(orbit, index) === name);
  return id >= 0 ? id : 0;
};

export function solveBigCubeBld(n: number, facelets: string): BigBldSolution {
  const kit = kitFor(n);
  const { model } = kit;
  if (facelets.length !== model.size) throw new BigCubeUnsolvableError();
  const raw = Uint8Array.from(facelets, letter => FACE_LETTERS.indexOf(letter));
  if (raw.some(color => color < 0)) throw new BigCubeUnsolvableError();
  const phases: BigBldPhase[] = [];
  const rotation = rotationToFixedCenters(model, raw);
  let state: CubeState = model.apply(raw, rotation);
  phases.push({ name: "bldRotate", moves: rotation });

  const signs = (s: CubeState) =>
    [kit.corner, ...(kit.midge ? [kit.midge] : []), ...kit.wings].map(orbit => permutationSign(pieceHomes(model, orbit, s)));
  const parity = PARITY_OPTIONS.find(option => signs(model.apply(state, option)).every(sign => sign === 0));
  if (!parity) throw new BigCubeUnsolvableError();
  state = model.apply(state, parity);
  phases.push({ name: "bldParity", moves: parity, note: parity.join(" ") });

  const names = (orbit: Orbit, steps: { first: number; second: number }[]) =>
    steps.map(step => `${model.name(orbit, step.first)} ${model.name(orbit, step.second)}`);
  /** Hoán vị một hay nhiều orbit cùng loại thành một giai đoạn; mỗi orbit một dòng ghi nhớ. */
  const permute = (orbits: Orbit[], label: string, bufferName: string, name: string) => {
    const moves: string[] = [];
    const notes: string[] = [];
    for (const orbit of orbits) {
      const home = pieceHomes(model, orbit, state);
      const buffer = bufferOf(kit, orbit, bufferName);
      const result = runPlan(n, orbit, state, home, buffer, true);
      state = result.state;
      moves.push(...result.moves);
      if (result.steps.length) notes.push(`${label} ${model.name(orbit, buffer)}: ${names(orbit, result.steps).join(", ")}`);
    }
    phases.push({ name, moves, note: notes.join(" · ") });
  };
  const orient = (orbit: Orbit, name: string) => {
    const fixed = fixOrientation(n, orbit, state);
    state = fixed.state;
    phases.push({
      name,
      moves: fixed.moves,
      note: fixed.pairs.map(([a, b]) => `${model.name(orbit, a)} ${model.name(orbit, b)}`).join(", "),
    });
  };
  const centers = (orbits: Orbit[], name: string) => {
    const moves: string[] = [];
    const notes: string[] = [];
    for (const orbit of orbits) {
      const home = centerHome(kit, orbit, state, [0, 1, 2, 3, 4, 5]);
      const result = runPlan(n, orbit, state, home, 0, true);
      state = result.state;
      moves.push(...result.moves);
      if (result.steps.length) notes.push(`${model.name(orbit, 0)}: ${names(orbit, result.steps).join(", ")}`);
    }
    phases.push({ name, moves, note: notes.join(" · ") });
  };

  permute(kit.wings, "wing", "UFr", "bldWings");
  if (kit.midge) {
    permute([kit.midge], "midge", "UF", "bldMidges");
    orient(kit.midge, "bldFlip");
  }
  permute([kit.corner], "corner", "UFR", "bldCorners");
  orient(kit.corner, "bldTwist");
  if (n === 5) {
    centers([kit.centers[0]!], "bldXCenters");
    centers([kit.centers[1]!], "bldTCenters");
  } else centers(kit.centers, "bldCenters");

  if (!state.every((color, sticker) => color === model.faceOf(sticker))) throw new BigCubeUnsolvableError();
  const kept = phases
    .filter(phase => phase.moves.length > 0)
    .map(phase => ({ ...phase, moves: simplifyTokens(phase.moves) }));
  return { moves: kept.flatMap(phase => phase.moves), phases: kept };
}

export async function solveBigCubeBldScramble(n: number, scramble: string): Promise<BigBldSolution> {
  const tokens = parseNxnMoves(scramble);
  if (!tokens.length) throw new Error("empty");
  const kit = kitFor(n);
  let state: CubeState = Uint8Array.from(nxnSolvedState(n), letter => FACE_LETTERS.indexOf(letter));
  for (const token of tokens) {
    if (!nxnMovePerm(n, token)) throw new Error(`Nước đi không hợp lệ: ${token}`);
    state = kit.model.apply(state, [token]);
  }
  return solveBigCubeBld(n, Array.from(state, color => FACE_LETTERS[color]).join(""));
}
