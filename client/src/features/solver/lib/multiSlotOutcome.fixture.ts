import { applyFastMoves, invertAlgorithm } from "@/lib/fastCube";
import { CROSS_TO_D_ROTATION } from "@/lib/scrambleOrientation";
import type { CrossColor, SolverResult } from "@/lib/solverRuntime";
import { sameOpeningFixture } from "./sameOpeningCandidate.fixture";

/** Synthetic boundary control, independently replayed. Natural engine case is tested separately. */
export function multiSlotOutcomeFixture(color: CrossColor, rotate = false, loss?: "cross" | "pair"): SolverResult {
  const r = sameOpeningFixture(color, true);
  const [opening, first, second, ...ll] = r.phases;
  const merged = { ...first!, moves: [...first!.moves, ...second!.moves] };
  const plan = [opening!, merged, ...ll].map(phase => ({ ...phase, moves: [...phase.moves] }));
  if (rotate) {
    plan[0]!.moves.push("y");
    plan[1]!.moves.unshift("y'");
  }
  if (loss) {
    const grip = CROSS_TO_D_ROTATION[color];
    const damage = [grip, loss === "cross" ? "L" : "B U B'", invertAlgorithm(grip)].filter(Boolean).join(" ");
    plan[1]!.moves.push(...damage.split(" "));
    plan.splice(2, 0, { ...plan[1]!, name: "finish", moves: invertAlgorithm(damage).split(" ") });
  }
  let state = r.initial_state;
  const trace: SolverResult["trace"] = [];
  const phases = plan.map(phase => {
    const start = trace.length;
    for (const move of phase.moves) trace.push({ index: trace.length + 1, phase: phase.name, move, state: state = applyFastMoves(state, move) });
    return { ...phase, start, end: trace.length, algorithm: phase.moves.join(" "), state_after: state };
  });
  return { ...r, phases, trace, final_state: state, algorithm: trace.map(s => s.move).join(" ") };
}
