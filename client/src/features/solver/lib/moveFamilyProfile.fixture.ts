import { applyFastMoves, invertAlgorithm, SOLVED_FAST_STATE } from "@/lib/fastCube";
import type { SolverResult } from "@/lib/solverRuntime";

export function profileFixture(): SolverResult {
  const moves = ["R", "R2", "L'", "U", "D2", "F'", "B", "Rw2", "M'", "E2", "x2", "y'"];
  const initial = applyFastMoves(SOLVED_FAST_STATE, invertAlgorithm(moves.join(" ")));
  let state = initial;
  const trace = moves.map((move, index) => ({ index: index + 1, phase: "finish", move, state: state = applyFastMoves(state, move) }));
  return { initial_state: initial, final_state: state, trace, algorithm: moves.join(" "), phases: [{ name: "finish", moves, algorithm: moves.join(" "), start: 0, end: moves.length, state_after: state, valid_after: true, predicate_after: true, case_id: null }], opening: { requested: "cross", target: "cross", achieved: "cross", attempts: ["cross"], did_fallback: false, fallback_count: 0 }, last_layer: { requested: "auto", achieved: "oll_pll", attempts: ["oll_pll"], did_fallback: false, fallback_count: 0 } };
}
