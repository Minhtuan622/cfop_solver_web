import { nxnMovePerm, nxnSolvedState, parseNxnMoves } from "@/lib/nxnCube";
import { simplifyTokens } from "../fourByFourReduction";
import { BigCubeUnsolvableError, fixOrientation, permutationSign, runPlan } from "./bigCubeOps";
import { FACE_LETTERS, pieceHomes, rotationToFixedCenters, type CubeState, type Orbit } from "./bigCubeModel";
import { centerHome, kitFor, type Kit } from "./bigCubeSolver";

/**
 * 5×5 BLD (mù): mỗi orbit có một mảnh đệm cố định; lần theo chu trình của mảnh đệm cho dãy đích (memo) và
 * mỗi cặp đích là một 3-cycle buffer → đích 1 → đích 2. Thứ tự: parity, wing, cạnh giữa (rồi lật), góc (rồi
 * xoắn), tâm X, tâm T. Parity: góc và cạnh giữa cùng lẻ sửa bằng R, chỉ cạnh giữa lẻ bằng lớp giữa 3R, wing lẻ
 * bằng lớp trong 2R; chọn tổ hợp ít nước nhất làm cả ba hoán vị đều chẵn.
 */

export type BigBldPhase = { name: string; moves: string[]; note?: string };
export type BigBldSolution = { moves: string[]; phases: BigBldPhase[] };

const PARITY_OPTIONS: string[][] = [[], ["R"], ["3R"], ["2R"], ["R", "3R"], ["R", "2R"], ["3R", "2R"], ["R", "3R", "2R"]];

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
    [kit.corner, kit.midge, kit.wing].map(orbit => permutationSign(pieceHomes(model, orbit, s)));
  const parity = PARITY_OPTIONS.find(option => signs(model.apply(state, option)).every(sign => sign === 0));
  if (!parity) throw new BigCubeUnsolvableError();
  state = model.apply(state, parity);
  phases.push({ name: "bldParity", moves: parity, note: parity.join(" ") });

  const names = (orbit: Orbit, steps: { first: number; second: number }[]) =>
    steps.map(step => `${model.name(orbit, step.first)} ${model.name(orbit, step.second)}`);
  const permute = (orbit: Orbit, label: string, bufferName: string, name: string) => {
    const home = pieceHomes(model, orbit, state);
    const result = runPlan(n, orbit, state, home, bufferOf(kit, orbit, bufferName), true);
    state = result.state;
    phases.push({
      name,
      moves: result.moves,
      note: result.steps.length ? `${label} ${bufferName}: ${names(orbit, result.steps).join(", ")}` : "",
    });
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
  const centers = (orbit: Orbit, name: string) => {
    const home = centerHome(kit, orbit, state, [0, 1, 2, 3, 4, 5]);
    const result = runPlan(n, orbit, state, home, 0, true);
    state = result.state;
    phases.push({
      name,
      moves: result.moves,
      note: result.steps.length ? `${model.name(orbit, 0)}: ${names(orbit, result.steps).join(", ")}` : "",
    });
  };

  permute(kit.wing, "wing", "UFr", "bldWings");
  permute(kit.midge, "midge", "UF", "bldMidges");
  orient(kit.midge, "bldFlip");
  permute(kit.corner, "corner", "UFR", "bldCorners");
  orient(kit.corner, "bldTwist");
  centers(kit.xCenter, "bldXCenters");
  centers(kit.tCenter, "bldTCenters");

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
