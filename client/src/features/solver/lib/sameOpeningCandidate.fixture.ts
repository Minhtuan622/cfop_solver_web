import { applyFastMoves, invertAlgorithm, SOLVED_FAST_STATE } from "@/lib/fastCube";
import { CROSS_TO_D_ROTATION } from "@/lib/scrambleOrientation";
import type { CrossColor, SolverResult } from "@/lib/solverRuntime";

export function sameOpeningFixture(color: CrossColor, reverse = false, single = false, openingMoves = ""): SolverResult {
  const grip = CROSS_TO_D_ROTATION[color];
  const frame = (alg: string) => [grip, alg, invertAlgorithm(grip)].filter(Boolean).join(" ");
  const fr = "R U R'", fl = "L' U' L";
  const initial = applyFastMoves(SOLVED_FAST_STATE, frame(single ? fr : `${fr} ${fl}`));
  let state = initial;
  const trace: SolverResult["trace"] = [];
  const frUndo = reverse || single ? invertAlgorithm(fr) : `${invertAlgorithm(fl)} ${invertAlgorithm(fr)} ${fl}`;
  const frStep = ["f2l_FR", frame(frUndo)] as const;
  const flStep = ["f2l_FL", frame(invertAlgorithm(fl))] as const;
  const plan = [["cross", openingMoves], ...(single ? [frStep] : reverse ? [flStep, frStep] : [frStep, flStep]), ["oll", ""], ["pll", ""]];
  const phases = plan.map(([name, text]) => {
    const moves = text ? text.split(" ") : [];
    const start = trace.length;
    for (const move of moves) trace.push({ index: trace.length + 1, phase: name!, move, state: state = applyFastMoves(state, move) });
    return { name: name!, moves, algorithm: text!, state_after: state, start, end: trace.length, valid_after: true, predicate_after: true, case_id: null };
  });
  return { initial_state: initial, final_state: state, phases, trace, algorithm: trace.map(s => s.move).join(" "), opening: { requested: "cross", target: "cross", achieved: "cross", attempts: ["cross"], did_fallback: false, fallback_count: 0 }, last_layer: { requested: "oll_pll", achieved: "oll_pll", attempts: ["oll_pll"], did_fallback: false, fallback_count: 0 } };
}
