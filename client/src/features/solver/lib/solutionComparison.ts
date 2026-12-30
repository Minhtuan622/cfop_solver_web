import { applyFastMoves, isSolvedAnyOrientation, parseFastMoves, SOLVED_FAST_STATE } from "@/lib/fastCube";
import { orientForCross } from "@/lib/scrambleOrientation";
import type { CrossColor, F2LSlot, LastLayerMode, OpeningMode, SolverResult, XCrossOptions } from "@/lib/solverRuntime";

export type ComparisonOpening = Extract<OpeningMode, "cross" | "xcross">;

// Rust Move::Display emits canonical whitespace-delimited face, wide, slice
// and rotation tokens. Do not accept comments/punctuation which fastCube's
// general-purpose input parser can silently strip from an engine response.
const MOVE_TOKEN = /^(?:[URFDLB]w?|[urfdlbMESxyz])(?:2|')?$/;

function replayNotation(state: string, notation: string): string | null {
  const moves = notation.trim().split(/\s+/).filter(Boolean);
  if (!moves.every(move => MOVE_TOKEN.test(move))) return null;
  return applyFastMoves(state, moves.join(" "));
}

/** Keep the original request as the reference. Do not silently repeat a failed XCross request. */
export function alternativeOpening(result: SolverResult): ComparisonOpening {
  return result.opening.requested === "cross" ? "xcross" : "cross";
}

/**
 * The Rust engine validates its own phases. Before offering a second replay, independently
 * reproduce every trace state with the browser's sticker permutation model. This also proves
 * that the rendered phase-move list and the trace used by playback agree.
 * The simplified phase algorithms and full algorithm are exported by
 * the report, so they must replay to the same states too.
 */
export function isReplayableSolution(result: SolverResult, initialState: string): boolean {
  if (initialState.length !== 54 || result.initial_state !== initialState) return false;
  let state = initialState;
  let offset = 0;
  try {
    for (const phase of result.phases) {
      if (!phase.valid_after || !phase.predicate_after || phase.start !== offset) return false;
      const phaseInitial = state;
      for (const move of phase.moves) {
        const trace = result.trace[offset];
        if (!trace || trace.index !== offset + 1 || trace.phase !== phase.name || trace.move !== move) return false;
        if (!MOVE_TOKEN.test(move)) return false;
        state = applyFastMoves(state, move);
        if (trace.state !== state) return false;
        offset += 1;
      }
      if (phase.end !== offset || phase.state_after !== state ||
        replayNotation(phaseInitial, phase.algorithm) !== state) return false;
    }
    return offset === result.trace.length && state === result.final_state && isSolvedAnyOrientation(state) &&
      replayNotation(initialState, result.algorithm) === state;
  } catch {
    return false;
  }
}

const OPENING_PAIRS = new Map<string, number>([
  ["cross", 0], ["xcross", 1], ["xxcross", 2], ["xxxcross", 3], ["xxxxcross", 4],
]);
const FACES = ["U", "R", "F", "D", "L", "B"] as const;
const CROSS_STICKERS = [28, 25, 32, 16, 34, 52, 30, 43];
const SLOT_STICKERS: Record<F2LSlot, readonly number[]> = {
  FR: [29, 15, 26, 23, 12],
  FL: [27, 24, 44, 21, 41],
  BR: [35, 51, 17, 48, 14],
  BL: [33, 42, 53, 50, 39],
};
const centerOrder = (state: string) => FACES.map((_, index) => state[index * 9 + 4]).join("");

function f2lCheckpoint(state: string, crossColor: CrossColor) {
  const crossFace = FACES.find((_, index) => state[index * 9 + 4] === crossColor);
  if (!crossFace) return null;
  const bottom = orientForCross(state, crossFace);
  // Rust's CROSS_ROTATIONS define the original front as well as the bottom.
  // Restore that side orientation even when a phase contains a cube rotation.
  const expectedCenters = centerOrder(orientForCross(SOLVED_FAST_STATE, crossColor));
  const held = ["", "y", "y'", "y2"].map(rotation => applyFastMoves(bottom, rotation))
    .find(candidate => centerOrder(candidate) === expectedCenters);
  if (!held) return null;
  const matches = (index: number) => held[index] === held[Math.floor(index / 9) * 9 + 4];
  const cross = CROSS_STICKERS.every(matches);
  const slots = new Set((Object.keys(SLOT_STICKERS) as F2LSlot[]).filter(slot => SLOT_STICKERS[slot].every(matches)));
  const f2l = cross && slots.size === 4;
  return {
    cross, slots, f2l,
    eo: f2l && [1, 3, 5, 7].every(matches),
    oll: f2l && Array.from({ length: 9 }, (_, index) => index).every(matches),
    solved: isSolvedAnyOrientation(held),
  };
}

/** Rust solve_f2l_with chooses one unsolved target, preserves Cross and
 * every previously solved (including incidental) slot at each boundary.
 * Last-layer claims have their own boundary preconditions and goals.
 * Missing/skipped substeps need not exist; verify only a named claim.
 */
function hasValidNamedPhaseObjectives(result: SolverResult, crossColor: CrossColor): boolean {
  let beforeState = result.phases[0]!.state_after;
  for (const phase of result.phases.slice(1)) {
    if (phase.name.startsWith("f2l_")) {
      const slot = phase.name.slice("f2l_".length) as F2LSlot;
      if (!Object.hasOwn(SLOT_STICKERS, slot)) return false;
      const before = f2lCheckpoint(beforeState, crossColor);
      const after = f2lCheckpoint(phase.state_after, crossColor);
      if (!before?.cross || !after?.cross || before.slots.has(slot) || !after.slots.has(slot) ||
        [...before.slots].some(previous => !after.slots.has(previous))) return false;
    } else if (["oll", "pll", "zbll", "1lll"].includes(phase.name)) {
      const before = f2lCheckpoint(beforeState, crossColor);
      const after = f2lCheckpoint(phase.state_after, crossColor);
      if (!before || !after) return false;
      // Rust last_layer.rs: OLL preserves F2L and orients the upper layer;
      // PLL starts oriented and solves; ZBLL requires EO, while 1LLL only
      // requires F2L. These are boundary predicates, so legal skips pass.
      if (phase.name === "oll" && (!before.f2l || !after.oll)) return false;
      if (phase.name === "pll" && (!before.oll || !after.solved)) return false;
      if (phase.name === "zbll" && (!before.eo || !after.solved)) return false;
      if (phase.name === "1lll" && (!before.f2l || !after.solved)) return false;
    }
    beforeState = phase.state_after;
  }
  return true;
}

/**
 * The comparison displays the engine's requested and achieved opening.
 * Exact replay alone does not prove the label: a solved full sequence can
 * still attach false opening telemetry. Check the original request and the
 * actual first phase's cross and each named pair in the original Cross hold.
 * Also verify each named F2L boundary: its target is newly solved without
 * losing Cross or previous pairs. Incidental extra pairs remain allowed.
 * Named last-layer phases must satisfy their declared boundary objectives.
 */
export function isVerifiedOpeningCandidate(
  result: SolverResult, initialState: string, crossColor: CrossColor, requested: OpeningMode,
  options: XCrossOptions & { openingFindResult?: boolean; lastLayer?: LastLayerMode } = {}
): boolean {
  if (!isReplayableSolution(result, initialState)) return false;
  // The comparison varies opening only. A result for another requested
  // last-layer strategy is not comparable even if its replay solves exactly.
  // The achieved strategy may legitimately differ through a solver fallback.
  if (options.lastLayer !== undefined && result.last_layer?.requested !== options.lastLayer) return false;
  const opening = result.opening;
  const phase = result.phases[0];
  if (!phase || opening.requested !== requested) return false;
  const target = requested === "auto" ? "xxxxcross" : requested;
  const achieved = opening.achieved === "none" ? "cross" : opening.achieved;
  const pairs = OPENING_PAIRS.get(achieved);
  const targetPairs = OPENING_PAIRS.get(target);
  const [phaseTier, ...claimedSlots] = phase.name.split("_");
  if (pairs === undefined || targetPairs === undefined || pairs > targetPairs ||
    opening.target !== target || phaseTier !== achieved) return false;
  if (claimedSlots.length !== pairs || new Set(claimedSlots).size !== pairs ||
    !claimedSlots.every(slot => Object.hasOwn(SLOT_STICKERS, slot))) return false;
  const slots = claimedSlots as F2LSlot[];
  // Rust opening.rs: exclusions filter candidate slot sets, XCross merely
  // prefers the requested slot, but XXCross and higher require it.
  if (slots.some(slot => options.excludedSlots?.includes(slot)) ||
    (pairs > 1 && options.preferredSlot && !slots.includes(options.preferredSlot))) return false;
  // Rust pipeline.rs uses "none" only when Find result is enabled for an
  // explicit extended opening and no extended tier is available. The
  // identical Cross replay must report "cross" for Auto or Find result off.
  const expectedUnavailable = requested !== "auto" && requested !== "cross" &&
    options.openingFindResult === true && achieved === "cross";
  if ((opening.achieved === "none") !== expectedUnavailable) return false;
  const expectedFallback = requested === "auto" ? achieved === "cross" : opening.achieved !== target;
  if (opening.did_fallback !== expectedFallback) return false;

  try {
    const first = f2lCheckpoint(phase.state_after, crossColor);
    if (!first?.cross) return false;
    return slots.every(slot => first.slots.has(slot)) && hasValidNamedPhaseObjectives(result, crossColor);
  } catch {
    return false;
  }
}

export type F2lPhaseOrder = {
  openingSlots: F2LSlot[];
  phases: { target: F2LSlot; gained: F2LSlot[]; turns: number }[];
};

/** Describe only the named, continuous opening-to-F2L milestones that can
 * be independently verified. Opening slots are observed, not newly gained;
 * a multi-slot phase does not say in which order the pairs were completed. */
export function verifiedF2lPhaseOrder(result: SolverResult, initialState: string, crossColor: CrossColor): F2lPhaseOrder | null {
  if (!isReplayableSolution(result, initialState)) return null;
  const first = result.phases[0];
  if (!first) return null;
  const [tier, ...claimed] = first.name.split("_");
  const expected = OPENING_PAIRS.get(tier!);
  if (expected === undefined || claimed.length !== expected || new Set(claimed).size !== expected) return null;
  try {
    let before = f2lCheckpoint(first.state_after, crossColor);
    if (!before?.cross || !hasValidNamedPhaseObjectives(result, crossColor)) return null;
    if (!claimed.every(slot => Object.hasOwn(SLOT_STICKERS, slot) && before!.slots.has(slot as F2LSlot))) return null;
    const openingSlots = [...before.slots];
    const phases: F2lPhaseOrder["phases"] = [];
    for (const phase of result.phases.slice(1)) {
      if (!phase.name.startsWith("f2l_")) {
        if (!before.f2l) return null;
        continue;
      }
      if (before.f2l) return null;
      const target = phase.name.slice(4) as F2LSlot; // Named objectives checked above.
      const after = f2lCheckpoint(phase.state_after, crossColor);
      if (!after?.cross) return null;
      const gained = [...after.slots].filter(slot => !before!.slots.has(slot));
      phases.push({ target, gained, turns: phase.moves.filter(move => !/^[xyz]/.test(move)).length });
      before = after;
    }
    return before.f2l ? { openingSlots, phases } : null;
  } catch {
    return null;
  }
}

export type MultiSlotOutcome = { phase: string; gained: F2LSlot[] };

/** Observe multiple completed pairs at a named F2L phase boundary. This is
 * evidence of a state change, not the solver's intent or a specific technique.
 * The comparison's candidates have passed request verification; independently
 * require complete replay and valid named milestones before showing details. */
export function verifiedMultiSlotOutcomes(result: SolverResult, initialState: string, crossColor: CrossColor): MultiSlotOutcome[] {
  if (!isReplayableSolution(result, initialState)) return [];
  const first = result.phases[0];
  if (!first || !OPENING_PAIRS.has(first.name.split("_")[0]!)) return [];
  try {
    if (!f2lCheckpoint(first.state_after, crossColor)?.cross || !hasValidNamedPhaseObjectives(result, crossColor)) return [];
    const outcomes: MultiSlotOutcome[] = [];
    let beforeState = first.state_after;
    for (const phase of result.phases.slice(1)) {
      if (phase.name.startsWith("f2l_")) {
        const before = f2lCheckpoint(beforeState, crossColor)!;
        const after = f2lCheckpoint(phase.state_after, crossColor)!;
        // The named objective validation above proves the chosen target was
        // gained with Cross and all prior pairs preserved, in the same hold.
        const gained = [...after.slots].filter(slot => !before.slots.has(slot));
        if (gained.length >= 2) outcomes.push({ phase: phase.name, gained });
      }
      beforeState = phase.state_after;
    }
    return outcomes;
  } catch {
    return [];
  }
}

export function sameSolutionSequence(first: SolverResult, second: SolverResult): boolean {
  return parseFastMoves(first.trace.map(step => step.move).join(" ")).join(" ") ===
    parseFastMoves(second.trace.map(step => step.move).join(" ")).join(" ");
}

/** Count notation tokens as written, not ETM, speed, effort or a claimed fingertrick score. */
export function solutionMeasures(result: SolverResult) {
  const moves = result.trace.map(step => step.move);
  const rotation = (move: string) => /^[xyz](?:2|')?$/.test(move);
  const rotationCount = moves.filter(rotation).length;
  const opening = result.phases[0]?.moves ?? [];
  return {
    turns: moves.length - rotationCount,
    rotations: rotationCount,
    openingTurns: opening.filter(move => !rotation(move)).length,
  };
}

/** Compare the common physical milestone, not the named opening tier.
 * Count execution tokens through the first reported opening/F2L boundary
 * at which Cross and all four pairs are solved. Never infer that boundary
 * from last-layer moves or an unfinished/mislabeled trace. */
export function verifiedF2lTurnMeasures(result: SolverResult, initialState: string, crossColor: CrossColor): {
  throughF2l: number; afterF2l: number;
} | null {
  if (!isReplayableSolution(result, initialState)) return null;
  const first = result.phases[0];
  if (!first || !OPENING_PAIRS.has(first.name.split("_")[0]!)) return null;
  try {
    if (!f2lCheckpoint(first.state_after, crossColor)?.cross ||
      !hasValidNamedPhaseObjectives(result, crossColor)) return null;
    for (const [index, phase] of result.phases.entries()) {
      if (index > 0 && !phase.name.startsWith("f2l_")) break;
      if (!f2lCheckpoint(phase.state_after, crossColor)?.f2l) continue;
      const throughF2l = result.trace.slice(0, phase.end).filter(step => !/^[xyz]/.test(step.move)).length;
      return { throughF2l, afterF2l: solutionMeasures(result).turns - throughF2l };
    }
  } catch {
    return null;
  }
  return null;
}

export function comparisonMeasures(result: SolverResult, initialState: string, crossColor: CrossColor) {
  return { ...solutionMeasures(result), f2l: verifiedF2lTurnMeasures(result, initialState, crossColor) };
}
export type ComparisonMeasures = ReturnType<typeof comparisonMeasures>;

/** Candidate minus original. Do not compare opening-only counts across tiers,
 * or invent phase deltas when either physical F2L milestone is absent. */
export function comparisonDelta(original: ComparisonMeasures, candidate: ComparisonMeasures) {
  return {
    turns: candidate.turns - original.turns,
    rotations: candidate.rotations - original.rotations,
    f2l: original.f2l && candidate.f2l ? {
      throughF2l: candidate.f2l.throughF2l - original.f2l.throughF2l,
      afterF2l: candidate.f2l.afterF2l - original.f2l.afterF2l,
    } : null,
  };
}

/** Rank the comparison panel's already request/phase-verified candidates by
 * observable execution tokens, not by an estimate of speed or difficulty.
 * The original must be replayable; each other candidate must solve the same
 * cube, and an identical normalized sequence must not add an extra rank.
 * Ties share a rank and retain the supplied order (original, alternate,
 * same-opening); opening turns are not compared across different opening tiers. */
export function rankDistinctCandidates(
  original: SolverResult,
  candidates: readonly (SolverResult | null)[],
): { result: SolverResult; rank: number }[] {
  const initialState = original.initial_state;
  if (!isReplayableSolution(original, initialState)) return [];
  const distinct = [original];
  for (const result of candidates) {
    if (result && isReplayableSolution(result, initialState) &&
      !distinct.some(previous => sameSolutionSequence(previous, result))) distinct.push(result);
  }
  const byMoves = distinct.map(result => ({ result, ...solutionMeasures(result) }))
    .sort((a, b) => a.turns - b.turns || a.rotations - b.rotations);
  let rank = 1;
  return byMoves.map(({ result, turns, rotations }, index) => {
    const previous = byMoves[index - 1];
    if (previous && (turns !== previous.turns || rotations !== previous.rotations)) rank = index + 1;
    return { result, rank };
  });
}

/** Pick a deterministic different first unsolved F2L target in the original cross hold.
 * Full or near-full F2L openings and missing named evidence offer no extra run. */
export function sameOpeningSlotOrder(original: SolverResult, crossColor: CrossColor): F2LSlot[] | null {
  const opening = original.phases[0];
  const first = original.phases[1];
  if (!opening || !first?.name.startsWith("f2l_")) return null;
  const firstSlot = first.name.slice(4) as F2LSlot;
  const checkpoint = f2lCheckpoint(opening.state_after, crossColor);
  const slots = Object.keys(SLOT_STICKERS) as F2LSlot[];
  if (!checkpoint?.cross || !slots.includes(firstSlot) || checkpoint.slots.has(firstSlot)) return null;
  const different = slots.find(slot => slot !== firstSlot && !checkpoint.slots.has(slot));
  return different ? [different, ...slots.filter(slot => slot !== different)] : null;
}

/** A same-opening candidate must preserve the actual opening, not just its requested tier.
 * Fixed order skips incidental solved slots; every named target must be the next unsolved one. */
export function isVerifiedSameOpeningCandidate(original: SolverResult, candidate: SolverResult, initialState: string, crossColor: CrossColor,
  requested: OpeningMode, options: XCrossOptions & { openingFindResult?: boolean; lastLayer?: LastLayerMode }, order: readonly F2LSlot[]): boolean {
  if (!isVerifiedOpeningCandidate(original, initialState, crossColor, requested, options) ||
      !isVerifiedOpeningCandidate(candidate, initialState, crossColor, requested, options) || sameSolutionSequence(original, candidate)) return false;
  const expected = sameOpeningSlotOrder(original, crossColor);
  if (!expected || expected.join(" ") !== order.join(" ")) return false;
  const before = original.phases[0]!;
  const after = candidate.phases[0]!;
  if (original.opening.achieved !== candidate.opening.achieved || before.name !== after.name || before.state_after !== after.state_after ||
      parseFastMoves(before.moves.join(" ")).join(" ") !== parseFastMoves(after.moves.join(" ")).join(" ")) return false;
  if (candidate.phases[1]?.name !== `f2l_${order[0]}` || candidate.phases[1]?.name === original.phases[1]?.name) return false;
  let checkpoint = f2lCheckpoint(after.state_after, crossColor);
  for (const phase of candidate.phases.slice(1)) {
    if (!checkpoint) return false;
    if (checkpoint.f2l) break;
    const target = order.find(slot => !checkpoint!.slots.has(slot));
    if (phase.name !== `f2l_${target}`) return false;
    checkpoint = f2lCheckpoint(phase.state_after, crossColor);
  }
  return checkpoint?.f2l === true;
}

/** Enumerate only deterministic canonical orders whose first target differs
 * from the original first unsolved pair, after the exact original opening. */
export function sameOpeningSlotOrders(original: SolverResult, crossColor: CrossColor): F2LSlot[][] {
  const opening = original.phases[0], first = original.phases[1];
  if (!opening || !first?.name.startsWith("f2l_")) return [];
  const firstSlot = first.name.slice(4) as F2LSlot;
  const slots = Object.keys(SLOT_STICKERS) as F2LSlot[];
  try {
    const checkpoint = f2lCheckpoint(opening.state_after, crossColor);
    if (!checkpoint?.cross || !slots.includes(firstSlot) || checkpoint.slots.has(firstSlot)) return [];
    return slots.filter(slot => slot !== firstSlot && !checkpoint.slots.has(slot))
      .map(first => [first, ...slots.filter(slot => slot !== first)]);
  } catch {
    return [];
  }
}

/** Verify any allowed explicitly requested canonical order without changing
 * the legacy verifier for the first deterministic alternative. */
export function isVerifiedSameOpeningOrderCandidate(
  original: SolverResult, candidate: SolverResult, initialState: string, crossColor: CrossColor,
  requested: OpeningMode, options: XCrossOptions & { openingFindResult?: boolean; lastLayer?: LastLayerMode },
  order: readonly F2LSlot[]
): boolean {
  if (!isVerifiedOpeningCandidate(original, initialState, crossColor, requested, options) ||
      !isVerifiedOpeningCandidate(candidate, initialState, crossColor, requested, options) ||
      sameSolutionSequence(original, candidate)) return false;
  if (!sameOpeningSlotOrders(original, crossColor).some(allowed =>
    allowed.length === order.length && allowed.every((slot, index) => slot === order[index]))) return false;
  const before = original.phases[0]!, after = candidate.phases[0]!;
  if (original.opening.achieved !== candidate.opening.achieved || before.name !== after.name ||
      before.state_after !== after.state_after ||
      parseFastMoves(before.moves.join(" ")).join(" ") !== parseFastMoves(after.moves.join(" ")).join(" ")) return false;
  const originalDetails = verifiedF2lPhaseOrder(original, initialState, crossColor);
  const details = verifiedF2lPhaseOrder(candidate, initialState, crossColor);
  if (!originalDetails || !details || originalDetails.openingSlots.join(",") !== details.openingSlots.join(",") ||
      candidate.phases[1]?.name !== `f2l_${order[0]}` || details.phases[0]?.target !== order[0] ||
      details.phases[0]?.target === originalDetails.phases[0]?.target) return false;
  const solved = new Set(details.openingSlots);
  for (const phase of details.phases) {
    if (phase.target !== order.find(slot => !solved.has(slot))) return false;
    for (const slot of phase.gained) {
      if (solved.has(slot)) return false;
      solved.add(slot);
    }
  }
  return solved.size === 4;
}

/** One deterministic second-target variation of an already verified path.
 * Keep the first target, then choose a different unsolved target in canonical
 * order. Incidental completed pairs are skipped, just as in the normal solver. */
export function secondTargetSlotOrder(reference: SolverResult, initialState: string, crossColor: CrossColor): F2LSlot[] | null {
  const details = verifiedF2lPhaseOrder(reference, initialState, crossColor);
  const first = details?.phases[0], second = details?.phases[1];
  if (!details || !first || !second) return null;
  const solved = new Set([...details.openingSlots, ...first.gained]);
  const slots = Object.keys(SLOT_STICKERS) as F2LSlot[];
  const remaining = slots.filter(slot => !solved.has(slot));
  const different = remaining.find(slot => slot !== second.target);
  if (remaining.length < 2 || !different) return null;
  return [first.target, different, ...slots.filter(slot => slot !== first.target && slot !== different)];
}

/** In addition to complete replay, preserve the exact opening and first F2L
 * phase of the chosen reference, and independently verify every next target. */
export function isVerifiedSecondTargetCandidate(reference: SolverResult, candidate: SolverResult, initialState: string, crossColor: CrossColor,
  requested: OpeningMode, options: XCrossOptions & { openingFindResult?: boolean; lastLayer?: LastLayerMode }, order: readonly F2LSlot[]): boolean {
  if (!isVerifiedOpeningCandidate(reference, initialState, crossColor, requested, options) ||
      !isVerifiedOpeningCandidate(candidate, initialState, crossColor, requested, options) || sameSolutionSequence(reference, candidate)) return false;
  const expected = secondTargetSlotOrder(reference, initialState, crossColor);
  if (!expected || expected.join(" ") !== order.join(" ") || reference.opening.achieved !== candidate.opening.achieved) return false;
  for (const index of [0, 1]) {
    const before = reference.phases[index], after = candidate.phases[index];
    if (!before || !after || before.name !== after.name || before.state_after !== after.state_after ||
        parseFastMoves(before.moves.join(" ")).join(" ") !== parseFastMoves(after.moves.join(" ")).join(" ")) return false;
  }
  const details = verifiedF2lPhaseOrder(candidate, initialState, crossColor);
  if (!details || details.phases[0]?.target !== order[0] || details.phases[1]?.target !== order[1]) return false;
  const solved = new Set(details.openingSlots);
  for (const phase of details.phases) {
    if (phase.target !== order.find(slot => !solved.has(slot))) return false;
    for (const slot of phase.gained) {
      if (solved.has(slot)) return false;
      solved.add(slot);
    }
  }
  return solved.size === 4;
}
