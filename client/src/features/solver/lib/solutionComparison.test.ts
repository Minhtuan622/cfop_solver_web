import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import * as wasm from "@solver-wasm/solver_wasm.js";
import { applyFastMoves, invertAlgorithm, isSolvedAnyOrientation, SOLVED_FAST_STATE, stateFromScramble } from "@/lib/fastCube";
import { CROSS_TO_D_ROTATION, heldNotationResult, orientForCross, scrambledState } from "@/lib/scrambleOrientation";
import type { CrossColor, OpeningMode, SolverResult, XCrossOptions } from "@/lib/solverRuntime";
import { alternativeOpening, isReplayableSolution, isVerifiedOpeningCandidate, rankDistinctCandidates, sameSolutionSequence, solutionMeasures, verifiedF2lTurnMeasures } from "./solutionComparison";

const initialState = scrambledState("R U R' U' L2 D F2 U R2 B' L F'");
const colors = ["U", "R", "F", "D", "L", "B"] as const;

// In the engine's canonical Cross grip R U R' leaves FR unsolved and
// the other three slots solved. Conjugate it back to studio coordinates.
// Deliberately supplied metadata can be changed without changing this replay.
function slotClaimFixture(color: CrossColor, label: string, tier: OpeningMode, rotation = ""): SolverResult {
  const grip = CROSS_TO_D_ROTATION[color];
  const setup = [grip, "R U R'", invertAlgorithm(grip)].filter(Boolean).join(" ");
  const initial = applyFastMoves(SOLVED_FAST_STATE, setup);
  const firstMoves = rotation ? rotation.split(" ") : [];
  const remainder = [invertAlgorithm(rotation), invertAlgorithm(setup)].filter(Boolean).join(" ").split(" ");
  let state = initial;
  const trace: SolverResult["trace"] = [];
  const phases = [ { name: label, moves: firstMoves }, { name: "f2l", moves: remainder } ].map(({ name, moves }) => {
    const start = trace.length;
    for (const move of moves) {
      state = applyFastMoves(state, move);
      trace.push({ index: trace.length + 1, phase: name, move, state });
    }
    return { name, moves, algorithm: moves.join(" "), state_after: state, start, end: trace.length, valid_after: true, predicate_after: true, case_id: null };
  });
  return {
    initial_state: initial, final_state: state, trace, phases, algorithm: trace.map(step => step.move).join(" "),
    opening: { requested: tier, target: tier, achieved: tier, attempts: [tier], did_fallback: false, fallback_count: 0 },
    last_layer: { requested: "auto", achieved: "oll_pll", attempts: ["oll_pll"], did_fallback: false, fallback_count: 0 },
  };
}

// Independent face-turn scrambles isolate FR and FL. A planar F2L phase
// can solve two pairs incidentally, but cannot claim the wrong slot or
// break Cross/previous pairs at its declared boundary.
function namedF2lFixture(
  color: CrossColor,
  scenario: "ordered" | "swapped" | "lost" | "crossLost" | "incidental",
  partial = false,
  rotation = ""
): SolverResult {
  const a = "R U R'", b = "L' U' L";
  const grip = CROSS_TO_D_ROTATION[color];
  const frame = (algorithm: string) => [grip, algorithm, invertAlgorithm(grip)].filter(Boolean).join(" ");
  const setup = scenario === "lost" || scenario === "crossLost" ? a : [a, b].join(" ");
  const initial = applyFastMoves(SOLVED_FAST_STATE, frame(setup));
  const first = scenario === "lost" ? [invertAlgorithm(a), b].join(" ")
    : scenario === "crossLost" ? [invertAlgorithm(a), "L"].join(" ")
      : scenario === "incidental" ? [invertAlgorithm(b), invertAlgorithm(a)].join(" ") : invertAlgorithm(b);
  const second = scenario === "lost" ? invertAlgorithm(b) : scenario === "crossLost" ? "L'" : invertAlgorithm(a);
  const opening = partial ? "xcross" : "cross";
  const plan = [
    { name: partial ? "xcross_BR" : "cross", text: rotation },
    { name: scenario === "swapped" || scenario === "lost" || scenario === "crossLost" ? "f2l_FR" : "f2l_FL",
      text: [invertAlgorithm(rotation), frame(first)].filter(Boolean).join(" ") },
    ...(scenario === "incidental" ? [] : [{ name: scenario === "ordered" ? "f2l_FR" : "f2l_FL", text: frame(second) }]),
  ];
  let state = initial;
  const trace: SolverResult["trace"] = [];
  const phases = plan.map(({ name, text }) => {
    const moves = text ? text.split(" ") : [];
    const start = trace.length;
    for (const move of moves) {
      state = applyFastMoves(state, move);
      trace.push({ index: trace.length + 1, phase: name, move, state });
    }
    return { name, moves, algorithm: text, state_after: state, start, end: trace.length, valid_after: true, predicate_after: true, case_id: null };
  });
  return {
    initial_state: initial, final_state: state, trace, phases, algorithm: trace.map(step => step.move).join(" "),
    opening: { requested: opening, target: opening, achieved: opening, attempts: [opening], did_fallback: false, fallback_count: 0 },
    last_layer: { requested: "auto", achieved: "oll_pll", attempts: ["oll_pll"], did_fallback: false, fallback_count: 0 },
  };
}

const eoUnfinished = "F R U R' U' F'";
const eoOriented = "R U R' U R U2 R'";
const f2lUnfinished = "R U R'";
const lastLayerClaimCases: readonly {
  label: string; setup: string; plan: readonly (readonly [string, string])[]; valid: boolean;
}[] = [
  { label: "OLL solved, PLL skip", setup: eoUnfinished, plan: [["oll", invertAlgorithm(eoUnfinished)], ["pll", ""]], valid: true },
  { label: "OLL skip, PLL solved", setup: "U", plan: [["oll", ""], ["pll", "U'"]], valid: true },
  { label: "both legal skips", setup: "", plan: [["oll", ""], ["pll", ""]], valid: true },
  { label: "rotated OLL boundary", setup: eoUnfinished, plan: [["oll", invertAlgorithm(eoUnfinished) + " y"], ["pll", "y'"]], valid: true },
  { label: "ZBLL with EO", setup: eoOriented, plan: [["zbll", invertAlgorithm(eoOriented)]], valid: true },
  { label: "1LLL without EO", setup: eoUnfinished, plan: [["1lll", invertAlgorithm(eoUnfinished)]], valid: true },
  { label: "false zero-move OLL", setup: eoUnfinished, plan: [["oll", ""], ["pll", invertAlgorithm(eoUnfinished)]], valid: false },
  { label: "OLL starts before F2L", setup: f2lUnfinished, plan: [["oll", invertAlgorithm(f2lUnfinished)], ["pll", ""]], valid: false },
  { label: "OLL loses F2L", setup: eoUnfinished, plan: [["oll", invertAlgorithm(eoUnfinished) + " R U R'"], ["finish", invertAlgorithm(f2lUnfinished)]], valid: false },
  { label: "PLL starts unoriented", setup: eoUnfinished, plan: [["pll", invertAlgorithm(eoUnfinished)]], valid: false },
  { label: "PLL ends unsolved", setup: "U2", plan: [["oll", ""], ["pll", "U"], ["finish", "U"]], valid: false },
  { label: "ZBLL starts without EO", setup: eoUnfinished, plan: [["zbll", invertAlgorithm(eoUnfinished)]], valid: false },
  { label: "ZBLL ends unsolved", setup: "U2", plan: [["zbll", "U"], ["finish", "U"]], valid: false },
  { label: "1LLL starts before F2L", setup: f2lUnfinished, plan: [["1lll", invertAlgorithm(f2lUnfinished)]], valid: false },
  { label: "1LLL ends unsolved", setup: "U2", plan: [["1lll", "U"], ["finish", "U"]], valid: false },
  { label: "generic legacy last layer", setup: eoUnfinished, plan: [["last_layer", invertAlgorithm(eoUnfinished)]], valid: true },
];

// Every claim fixture is a legal full sticker replay. Only the phase
// objective changes: a final solved result cannot prove an earlier label.
function lastLayerClaimFixture(
  color: CrossColor, setup: string, plan: readonly (readonly [string, string])[],
  rotation = "", finalRotation = ""
): SolverResult {
  const grip = CROSS_TO_D_ROTATION[color];
  const frame = (algorithm: string) => algorithm ? [grip, algorithm, invertAlgorithm(grip)].filter(Boolean).join(" ") : "";
  const initial = applyFastMoves(SOLVED_FAST_STATE, frame(setup));
  const fullPlan = [{ name: "cross", text: rotation }, ...plan.map(([name, text], index) => ({
    name, text: [index === 0 ? invertAlgorithm(rotation) : "", frame(text), index === plan.length - 1 ? finalRotation : ""].filter(Boolean).join(" "),
  }))];
  let state = initial;
  const trace: SolverResult["trace"] = [];
  const phases = fullPlan.map(({ name, text }) => {
    const moves = text ? text.split(" ") : [];
    const start = trace.length;
    for (const move of moves) {
      state = applyFastMoves(state, move);
      trace.push({ index: trace.length + 1, phase: name, move, state });
    }
    return { name, moves, algorithm: text, state_after: state, start, end: trace.length, valid_after: true, predicate_after: true, case_id: null };
  });
  return {
    initial_state: initial, final_state: state, trace, phases, algorithm: trace.map(step => step.move).join(" "),
    opening: { requested: "cross", target: "cross", achieved: "cross", attempts: ["cross"], did_fallback: false, fallback_count: 0 },
    last_layer: { requested: "auto", achieved: "oll_pll", attempts: ["oll_pll"], did_fallback: false, fallback_count: 0 },
  };
}

beforeAll(() => {
  const file = path.resolve(import.meta.dirname, "../../../../../packages/solver/solver-wasm/pkg/solver_wasm_bg.wasm");
  wasm.initSync({ module: readFileSync(file) });
});

describe("independent CFOP candidate verification", () => {
  it.each(colors)("replays two actual WASM candidates from identical state with cross colour %s", color => {
    const options = { crossColor: color, openingDepth: 8, directNodeBudget: 5000, lastLayer: "auto" } as const;
    const original = wasm.solve(initialState, { ...options, opening: "cross" });
    const alternative = wasm.solve(initialState, { ...options, opening: alternativeOpening(original) });
    expect(isReplayableSolution(original, initialState)).toBe(true);
    expect(isReplayableSolution(alternative, initialState)).toBe(true);
    expect(isVerifiedOpeningCandidate(original, initialState, color, "cross")).toBe(true);
    expect(isVerifiedOpeningCandidate(alternative, initialState, color, "xcross")).toBe(true);
    expect(isVerifiedOpeningCandidate(original, initialState, color, "xcross")).toBe(false);
    expect(original.initial_state).toBe(alternative.initial_state);
    expect(original.opening.achieved).toBe("cross");
    expect(alternative.opening.achieved).toBe("xcross");
    expect(sameSolutionSequence(original, alternative)).toBe(false);
    expect(alternativeOpening(alternative)).toBe("cross");
    expect(solutionMeasures(original).turns + solutionMeasures(original).rotations).toBe(original.trace.length);
    // Both candidates have just passed independent phase/trace validation.
    // Compute the expected rank directly from physical execution tokens.
    const rawCounts = (result: SolverResult) => {
      const rotations = result.trace.filter(step => /^[xyz]/.test(step.move)).length;
      return { turns: result.trace.length - rotations, rotations };
    };
    const first = rawCounts(original), second = rawCounts(alternative);
    const difference = first.turns - second.turns || first.rotations - second.rotations;
    const ranked = rankDistinctCandidates(original, [alternative, structuredClone(original)]);
    expect(ranked).toHaveLength(2);
    expect(ranked.find(entry => entry.result === original)?.rank).toBe(difference > 0 ? 2 : 1);
    expect(ranked.find(entry => entry.result === alternative)?.rank).toBe(difference < 0 ? 2 : 1);
    // Report copy uses simplified algorithms expressed in the held frame,
    // not the raw trace. Verify this separately for both genuine candidates.
    for (const candidate of [original, alternative]) {
      // The first stage and the contiguous named F2L stages end at
      // the actual Rust F2L checkpoint (named phase objectives verified above).
      const lastF2l = candidate.phases.findLast((phase, index) => index === 0 || phase.name.startsWith("f2l_"))!;
      const turns = (trace: SolverResult["trace"]) => trace.filter(step => !/^[xyz]/.test(step.move)).length;
      expect(verifiedF2lTurnMeasures(candidate, initialState, color)).toEqual({
        throughF2l: turns(candidate.trace.slice(0, lastF2l.end)),
        afterF2l: turns(candidate.trace.slice(lastF2l.end)),
      });
      const held = heldNotationResult(candidate, color);
      let state = orientForCross(initialState, color);
      for (let index = 0; index < candidate.phases.length; index += 1) {
        state = applyFastMoves(state, held.phases[index]!.algorithm);
        expect(state).toBe(orientForCross(candidate.phases[index]!.state_after, color));
      }
      expect(state).toBe(orientForCross(candidate.final_state, color));
      expect(applyFastMoves(orientForCross(initialState, color), held.algorithm)).toBe(state);
    }
  });

  it("refuses a trace from another cube and tampered trace, phase or final states", () => {
    const original = wasm.solve(initialState, { crossColor: "D", opening: "cross" });
    expect(isReplayableSolution(original, SOLVED_FAST_STATE)).toBe(false);
    const changedTrace = structuredClone(original);
    changedTrace.trace[0]!.state = SOLVED_FAST_STATE;
    expect(isReplayableSolution(changedTrace, initialState)).toBe(false);
    const changedPhase = structuredClone(original);
    changedPhase.phases[0]!.moves[0] = "x y";
    expect(isReplayableSolution(changedPhase, initialState)).toBe(false);
    const wrongFinal = { ...original, final_state: initialState };
    expect(isReplayableSolution(wrongFinal, initialState)).toBe(false);
    const incomplete = { ...original, phases: [], trace: [], final_state: initialState };
    expect(isReplayableSolution(incomplete, initialState)).toBe(false);
  });

  it("rejects a correct trace with incorrect report/copy algorithms or tolerated punctuation", () => {
    const original = wasm.solve(initialState, { crossColor: "D", opening: "cross" });
    // These payloads retain the genuine replay trace but have corrupt text
    // used by copy and export; they must not be offered as verified candidates.
    const corruptPhase = structuredClone(original);
    corruptPhase.phases[0]!.algorithm = "x";
    expect(isReplayableSolution(corruptPhase, initialState)).toBe(false);
    expect(isReplayableSolution({ ...original, algorithm: "x" }, initialState)).toBe(false);
    const punctuation = structuredClone(original);
    punctuation.phases[0]!.moves[0] += ",";
    punctuation.trace[0]!.move += ",";
    expect(isReplayableSolution(punctuation, initialState)).toBe(false);
    const corruptCopy = structuredClone(original);
    corruptCopy.phases[0]!.algorithm += ",";
    expect(isReplayableSolution(corruptCopy, initialState)).toBe(false);
  });

  it("rejects a fully replayable result with an overstated opening tier", () => {
    const initial = stateFromScramble("R U R'");
    const original = wasm.solve(initial, { crossColor: "D", opening: "cross" });
    expect(original.phases[0]!.state_after).toBe(initial); // Cross already solved, one F2L slot is not.
    expect(isVerifiedOpeningCandidate(original, initial, "D", "cross")).toBe(true);
    const falseClaim = structuredClone(original);
    falseClaim.opening = { ...falseClaim.opening, requested: "xxxxcross", target: "xxxxcross", achieved: "xxxxcross" };
    falseClaim.phases[0]!.name = "xxxxcross_FR_FL_BL_BR";
    for (const step of falseClaim.trace.slice(0, falseClaim.phases[0]!.end)) step.phase = falseClaim.phases[0]!.name;
    expect(isReplayableSolution(falseClaim, initial)).toBe(true);
    expect(isVerifiedOpeningCandidate(falseClaim, initial, "D", "xxxxcross")).toBe(false);
  });

  it("accepts real explicit fallback and unavailable opening, and Auto's Cross fallback", () => {
    const options = { crossColor: "F", excludedSlots: ["FR", "FL", "BR", "BL"] } as const;
    const fallback = wasm.solve(initialState, { ...options, opening: "xcross" });
    expect(fallback.opening.achieved).toBe("cross");
    expect(isVerifiedOpeningCandidate(fallback, initialState, "F", "xcross", { openingFindResult: false })).toBe(true);
    expect(isReplayableSolution(fallback, initialState)).toBe(true);
    expect(isVerifiedOpeningCandidate(fallback, initialState, "F", "xcross", { openingFindResult: true })).toBe(false);
    const unavailable = wasm.solve(initialState, { ...options, opening: "xcross", openingFindResult: true });
    expect(unavailable.opening.achieved).toBe("none");
    expect(isVerifiedOpeningCandidate(unavailable, initialState, "F", "xcross", { openingFindResult: true })).toBe(true);
    expect(isReplayableSolution(unavailable, initialState)).toBe(true);
    expect(isVerifiedOpeningCandidate(unavailable, initialState, "F", "xcross", { openingFindResult: false })).toBe(false);
    const auto = wasm.solve(initialState, { ...options, opening: "auto" });
    expect(auto.opening.achieved).toBe("cross");
    expect(isVerifiedOpeningCandidate(auto, initialState, "F", "auto", { openingFindResult: false })).toBe(true);
    expect(isVerifiedOpeningCandidate(auto, initialState, "F", "auto", { openingFindResult: true })).toBe(true);
  });

  it.each(colors)("verifies named slots, not just their number, in the original grip (%s)", color => {
    const wrong = slotClaimFixture(color, "xcross_FR", "xcross");
    expect(isReplayableSolution(wrong, wrong.initial_state)).toBe(true);
    expect(isVerifiedOpeningCandidate(wrong, wrong.initial_state, color, "xcross")).toBe(false);
    for (const rotation of ["", "y", "x", "z'", "x y"]) {
      const real = slotClaimFixture(color, "xcross_FL", "xcross", rotation);
      expect(isVerifiedOpeningCandidate(real, real.initial_state, color, "xcross", { preferredSlot: "FR", excludedSlots: ["FR"] })).toBe(true);
      expect(isVerifiedOpeningCandidate(real, real.initial_state, color, "xcross", { excludedSlots: ["FL"] })).toBe(false);
      const wrongRotated = slotClaimFixture(color, "xcross_FR", "xcross", rotation);
      expect(isReplayableSolution(wrongRotated, wrongRotated.initial_state)).toBe(true);
      expect(isVerifiedOpeningCandidate(wrongRotated, wrongRotated.initial_state, color, "xcross")).toBe(false);
    }
    for (const malformed of ["xcross", "xcross_FL_FL", "xcross_NO", "xcross_FL_BR"]) {
      const result = slotClaimFixture(color, malformed, "xcross");
      expect(isReplayableSolution(result, result.initial_state)).toBe(true);
      expect(isVerifiedOpeningCandidate(result, result.initial_state, color, "xcross")).toBe(false);
    }
    const multi = slotClaimFixture(color, "xxcross_FL_BR", "xxcross");
    expect(isVerifiedOpeningCandidate(multi, multi.initial_state, color, "xxcross", { preferredSlot: "BR", excludedSlots: ["BL"] })).toBe(true);
    expect(isVerifiedOpeningCandidate(multi, multi.initial_state, color, "xxcross", { preferredSlot: "BL" })).toBe(false);
    expect(isVerifiedOpeningCandidate(multi, multi.initial_state, color, "xxcross", { excludedSlots: ["FL"] })).toBe(false);
    const repeated = slotClaimFixture(color, "xxcross_FL_FL", "xxcross");
    expect(isVerifiedOpeningCandidate(repeated, repeated.initial_state, color, "xxcross")).toBe(false);
  });

  it.each(["xcross", "xxcross", "xxxcross", "xxxxcross"] as const)("distinguishes Cross fallback from unavailable for explicit %s", requested => {
    const fallback = slotClaimFixture("D", "cross", requested);
    fallback.opening = { ...fallback.opening, achieved: "cross", did_fallback: true };
    const unavailable = structuredClone(fallback);
    unavailable.opening.achieved = "none";
    const options: XCrossOptions = { excludedSlots: ["FR", "FL", "BL", "BR"] };
    expect(isReplayableSolution(fallback, fallback.initial_state)).toBe(true);
    expect(isReplayableSolution(unavailable, unavailable.initial_state)).toBe(true);
    expect(isVerifiedOpeningCandidate(fallback, fallback.initial_state, "D", requested, { ...options, openingFindResult: false })).toBe(true);
    expect(isVerifiedOpeningCandidate(fallback, fallback.initial_state, "D", requested, { ...options, openingFindResult: true })).toBe(false);
    expect(isVerifiedOpeningCandidate(unavailable, unavailable.initial_state, "D", requested, { ...options, openingFindResult: false })).toBe(false);
    expect(isVerifiedOpeningCandidate(unavailable, unavailable.initial_state, "D", requested, { ...options, openingFindResult: true })).toBe(true);
    const cross = slotClaimFixture("D", "cross", "cross");
    expect(isVerifiedOpeningCandidate(cross, cross.initial_state, "D", "cross", { openingFindResult: true })).toBe(true);
    const achieved = slotClaimFixture("D", "xcross_FL", requested);
    achieved.opening.achieved = "xcross";
    achieved.opening.did_fallback = requested !== "xcross";
    expect(isVerifiedOpeningCandidate(achieved, achieved.initial_state, "D", requested, { openingFindResult: true })).toBe(true);
  });

  it("accepts real Rust soft XCross preference and hard multi-slot preference", () => {
    const crossColor = "R";
    const grip = CROSS_TO_D_ROTATION[crossColor];
    // All four F2L pairs solved, only the opposite layer is turned.
    const initial = stateFromScramble([grip, "U", invertAlgorithm(grip)].filter(Boolean).join(" "));
    const soft: XCrossOptions = { preferredSlot: "FR", excludedSlots: ["FR"] };
    const alternate = wasm.solve(initial, { crossColor, opening: "xcross", ...soft });
    expect(alternate.opening.achieved).toBe("xcross");
    expect(alternate.phases[0]!.name).not.toBe("xcross_FR");
    expect(isVerifiedOpeningCandidate(alternate, initial, crossColor, "xcross", soft)).toBe(true);

    const hard: XCrossOptions = { preferredSlot: "BR", excludedSlots: ["FL"] };
    const multi = wasm.solve(initial, { crossColor, opening: "xxcross", ...hard });
    expect(multi.opening.achieved).toBe("xxcross");
    expect(multi.phases[0]!.name.split("_")).toContain("BR");
    expect(multi.phases[0]!.name.split("_")).not.toContain("FL");
    expect(isVerifiedOpeningCandidate(multi, initial, crossColor, "xxcross", hard)).toBe(true);
  });

  it("requires the originally requested last-layer mode, not the achieved mode", () => {
    // Edge orientation is unfinished, while Cross and F2L are solved.
    // ZBLL requires EO, so this is a genuine OLL+PLL fallback.
    const initial = stateFromScramble("F R U R' U' F'");
    const modes = ["auto", "oll_pll", "zbll", "1lll"] as const;
    for (const requested of modes) {
      const result = wasm.solve(initial, { crossColor: "D", opening: "cross", lastLayer: requested });
      expect(isReplayableSolution(result, initial)).toBe(true);
      expect(result.last_layer.requested).toBe(requested);
      if (requested === "zbll") {
        expect(result.last_layer.achieved).toBe("oll_pll");
        expect(result.last_layer.did_fallback).toBe(true);
      }
      for (const expected of modes) {
        expect(isVerifiedOpeningCandidate(result, initial, "D", "cross", { lastLayer: expected })).toBe(expected === requested);
      }
      const legacy = structuredClone(result);
      Reflect.deleteProperty(legacy, "last_layer");
      expect(isReplayableSolution(legacy, initial)).toBe(true);
      expect(isVerifiedOpeningCandidate(legacy, initial, "D", "cross", { lastLayer: requested })).toBe(false);
    }
  });

  it.each(colors)("checks named F2L objectives, prior pairs and Cross at the phase boundary (%s)", color => {
    for (const partial of [false, true]) {
      for (const rotation of ["", "y", "x"]) {
        for (const scenario of ["ordered", "swapped", "lost", "crossLost", "incidental"] as const) {
          const result = namedF2lFixture(color, scenario, partial, rotation);
          expect(result.final_state).toBe(SOLVED_FAST_STATE);
          // All five cases replay fully and report predicate_after=true.
          expect(isReplayableSolution(result, result.initial_state)).toBe(true);
          expect(isVerifiedOpeningCandidate(result, result.initial_state, color, partial ? "xcross" : "cross")).toBe(
            scenario === "ordered" || scenario === "incidental"
          );
        }
      }
    }
    const fallback = namedF2lFixture(color, "ordered");
    fallback.opening = { requested: "xcross", target: "xcross", achieved: "none", attempts: ["xcross", "cross"], did_fallback: true, fallback_count: 1 };
    expect(isVerifiedOpeningCandidate(fallback, fallback.initial_state, color, "xcross", { openingFindResult: true })).toBe(true);

    // A generic older F2L phase has no named claim; do not demand a fixed
    // count or reject legitimate omitted/incidentally solved substeps.
    const generic = namedF2lFixture(color, "ordered");
    const first = generic.phases[1]!;
    first.name = "f2l";
    for (const step of generic.trace.slice(first.start, first.end)) step.phase = first.name;
    expect(isVerifiedOpeningCandidate(generic, generic.initial_state, color, "cross")).toBe(true);

    const repeated = namedF2lFixture(color, "ordered");
    const second = repeated.phases[2]!;
    second.name = "f2l_FL";
    for (const step of repeated.trace.slice(second.start, second.end)) step.phase = second.name;
    expect(isReplayableSolution(repeated, repeated.initial_state)).toBe(true);
    expect(isVerifiedOpeningCandidate(repeated, repeated.initial_state, color, "cross")).toBe(false);
  });

  it.each(colors)("verifies explicit last-layer objectives, including skips and rotated boundaries (%s)", color => {
    for (const fixture of lastLayerClaimCases) {
      for (const rotation of ["", "x", "y'"]) {
        for (const finalRotation of ["", "z2"]) {
          const result = lastLayerClaimFixture(color, fixture.setup, fixture.plan, rotation, finalRotation);
          expect(isSolvedAnyOrientation(result.final_state), fixture.label).toBe(true);
          expect(isReplayableSolution(result, result.initial_state), fixture.label).toBe(true);
          expect(isVerifiedOpeningCandidate(result, result.initial_state, color, "cross"), fixture.label).toBe(fixture.valid);
        }
      }
    }
  });

  it("accepts real WASM zero-move skips and direct ZBLL/1LLL catalog cases", () => {
    const solved = wasm.solve(SOLVED_FAST_STATE, { crossColor: "D", opening: "cross", lastLayer: "oll_pll" });
    expect(solved.phases.find(phase => phase.name === "oll")?.moves).toEqual([]);
    expect(solved.phases.find(phase => phase.name === "pll")?.moves).toEqual([]);
    expect(isVerifiedOpeningCandidate(solved, SOLVED_FAST_STATE, "D", "cross", { lastLayer: "oll_pll" })).toBe(true);
    // The exact inverse of a known Rust catalog case is directly recognized.
    for (const [mode, algorithm] of [
      ["zbll", "R U2 R2 F2 U' R2 U' R2 U F2 U R"], // ZBLLAS-001
      ["1lll", "R U2 R2 F R U R' U' F' U R U R' F R F'"], // 1LLL-01-003
    ] as const) {
      const initial = stateFromScramble(invertAlgorithm(algorithm));
      const result = wasm.solve(initial, { crossColor: "D", opening: "cross", lastLayer: mode });
      expect(result.last_layer.achieved).toBe(mode);
      expect(result.phases.at(-1)?.name).toBe(mode);
      expect(isVerifiedOpeningCandidate(result, initial, "D", "cross", { lastLayer: mode })).toBe(true);
    }
  });

  it("counts written rotations separately; half turns count once", () => {
    const moves = ["R2", "U", "x'", "y2", "Rw'", "M"];
    const phase = { moves: moves.slice(0, 3) };
    const result = { trace: moves.map(move => ({ move })), phases: [phase] } as SolverResult;
    expect(solutionMeasures(result)).toEqual({ turns: 4, rotations: 2, openingTurns: 2 });
    const same = { ...result, trace: moves.map(move => ({ move: move === "Rw'" ? "r'" : move })) } as SolverResult;
    expect(sameSolutionSequence(result, same)).toBe(true);
    // A different valid written sequence isn't incorrectly deduplicated by final state.
    const a = ["R", "R"];
    const b = ["R2"];
    expect(applyFastMoves(SOLVED_FAST_STATE, a.join(" "))).toBe(applyFastMoves(SOLVED_FAST_STATE, b.join(" ")));
    expect(sameSolutionSequence(
      { trace: a.map(move => ({ move })) } as SolverResult,
      { trace: b.map(move => ({ move })) } as SolverResult
    )).toBe(false);
  });
});
