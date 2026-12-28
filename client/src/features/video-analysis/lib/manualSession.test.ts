import { describe, expect, it } from "vitest";
import {
  EMPTY_SESSION,
  manualSessionSchema,
  MAX_SESSION_MOVES,
  scrambleProblem,
  sessionFromReconstruction,
  sessionIssues,
  sessionReducer,
  toReconstruction,
  viewSession,
  type ManualSession,
} from "./manualSession";
import { videoReconstructionSchema } from "./reconstruction";

const SOLVED_BY: ManualSession = {
  ...EMPTY_SESSION,
  scramble: "R U",
  inspection: "",
  startMs: 1000,
  endMs: 3000,
  moves: [
    { move: "U'", startMs: 1500, endMs: 1500, confidence: 1 },
    { move: "R'", startMs: 2000, endMs: 2000, confidence: 1 },
  ],
};

const run = (state: ManualSession, ...actions: Parameters<typeof sessionReducer>[1][]) =>
  actions.reduce(sessionReducer, state);

describe("sessionReducer", () => {
  it("adds moves in time order, several at once sharing one time", () => {
    const state = run(EMPTY_SESSION, { type: "addMoves", moves: ["R", "U"], ms: 2000.4 }, { type: "addMoves", moves: ["F"], ms: 500 });
    expect(state.moves.map(item => [item.move, item.endMs])).toEqual([["F", 500], ["R", 2000], ["U", 2000]]);
    expect(state.moves.every(item => item.confidence === 1 && item.startMs === item.endMs)).toBe(true);
  });

  it("keeps the order of equal times and inserts after them", () => {
    const state = run(EMPTY_SESSION, { type: "addMoves", moves: ["R"], ms: 100 }, { type: "addMoves", moves: ["U"], ms: 100 });
    expect(state.moves.map(item => item.move)).toEqual(["R", "U"]);
  });

  it("edits, retimes, removes and clears moves", () => {
    let state = run(SOLVED_BY, { type: "editMove", index: 0, move: "U2" });
    expect(state.moves[0].move).toBe("U2");
    state = run(state, { type: "retimeMove", index: 0, ms: 2500 });
    expect(state.moves.map(item => [item.move, item.endMs])).toEqual([["R'", 2000], ["U2", 2500]]);
    state = run(state, { type: "removeMove", index: 0 });
    expect(state.moves.map(item => item.move)).toEqual(["U2"]);
    expect(run(state, { type: "removeLast" }).moves).toEqual([]);
    expect(run(SOLVED_BY, { type: "clearMoves" }).moves).toEqual([]);
    expect(run(SOLVED_BY, { type: "retimeMove", index: 9, ms: 1 })).toBe(SOLVED_BY);
  });

  it("preserves exact session identity when a move stays unchanged or does not exist", () => {
    expect(run(SOLVED_BY, { type: "editMove", index: 0, move: "U'" })).toBe(SOLVED_BY);
    expect(run(SOLVED_BY, { type: "editMove", index: 99, move: "U2" })).toBe(SOLVED_BY);
    expect(run(SOLVED_BY, { type: "editMove", index: 0, move: "U2" })).not.toBe(SOLVED_BY);
  });

  it("sets scramble, orientation and marks, and loads a whole session", () => {
    const state = run(EMPTY_SESSION, { type: "setScramble", scramble: "R U" }, { type: "setInspection", inspection: "" }, { type: "markStart", ms: 10.6 }, { type: "markEnd", ms: -5 });
    expect(state).toMatchObject({ scramble: "R U", inspection: "", startMs: 11, endMs: 0 });
    expect(run(EMPTY_SESSION, { type: "load", session: SOLVED_BY })).toBe(SOLVED_BY);
  });
});

describe("viewSession", () => {
  it("returns the cube after every move and whether it ends solved", () => {
    const view = viewSession(SOLVED_BY);
    expect(view.states).toHaveLength(3);
    expect(view.solved).toBe(true);
    expect(viewSession({ ...SOLVED_BY, moves: SOLVED_BY.moves.slice(0, 1) }).solved).toBe(false);
  });

  it("reports an unreadable scramble", () => {
    expect(viewSession({ ...SOLVED_BY, scramble: "R Q" })).toEqual({ states: [], scrambleValid: false, solved: false });
  });
});

describe("scrambleProblem", () => {
  it("tells empty from unreadable scrambles", () => {
    expect(scrambleProblem("  ")).toBe("empty");
    expect(scrambleProblem("R Q")).toBe("unsupported");
    expect(scrambleProblem("R U2 F'")).toBeNull();
  });
});

describe("sessionIssues", () => {
  it("accepts a complete session", () => {
    expect(sessionIssues(SOLVED_BY)).toEqual([]);
  });

  it("lists what is missing", () => {
    expect(sessionIssues(EMPTY_SESSION)).toEqual(["scrambleMissing", "marksMissing", "noMoves"]);
    expect(sessionIssues({ ...SOLVED_BY, scramble: "R Q" })).toContain("scrambleUnsupported");
    expect(sessionIssues({ ...SOLVED_BY, endMs: 1000 })).toContain("marksOrder");
    expect(sessionIssues({ ...SOLVED_BY, moves: SOLVED_BY.moves.slice(0, 1) })).toEqual(["notSolved"]);
  });

  it("warns, without blocking, about moves outside the marks", () => {
    expect(sessionIssues({ ...SOLVED_BY, endMs: 1800 })).toEqual(["movesOutsideMarks"]);
    const before = { ...SOLVED_BY, moves: [{ ...SOLVED_BY.moves[0], startMs: 900 }, SOLVED_BY.moves[1]] };
    expect(sessionIssues(before)).toEqual(["movesOutsideMarks"]);
    expect(sessionIssues({ ...SOLVED_BY, endMs: SOLVED_BY.startMs! + 0.1 })).toContain("marksOrder");
  });

  it("refuses more moves than the history can keep", () => {
    const many = { ...SOLVED_BY, moves: Array.from({ length: 401 }, () => ({ move: "R", startMs: 1500, endMs: 1500, confidence: 1 })) };
    expect(sessionIssues(many)).toContain("tooManyMoves");
  });
});

describe("conversion", () => {
  it("exports a manual reconstruction in the shared format and loads it back", () => {
    const reconstruction = toReconstruction(SOLVED_BY);
    expect(videoReconstructionSchema.parse(reconstruction)).toEqual(reconstruction);
    expect(reconstruction.producer).toBe("manual");
    expect(sessionFromReconstruction(reconstruction, { startMs: 1000, endMs: 3000 })).toEqual(SOLVED_BY);
  });

  it("validates a stored session", () => {
    expect(manualSessionSchema.safeParse(SOLVED_BY).success).toBe(true);
    expect(manualSessionSchema.safeParse({ ...SOLVED_BY, inspection: "R" }).success).toBe(false);
  });
});

describe("session limits", () => {
  const atCapacity: ManualSession = {...SOLVED_BY, moves: Array.from({length:MAX_SESSION_MOVES}, (_,i)=>({
    move: i%2 ? "R'" : "R", startMs:1500+i*2, endMs:1501+i*2, confidence: i%2 ? 0.3 : 0.9
  }))};

  it("rejects an oversized batch atomically instead of keeping only its first tokens", () => {
    const many = Array.from({ length: MAX_SESSION_MOVES + 20 }, () => "R");
    expect(sessionReducer(EMPTY_SESSION, { type: "addMoves", moves: many, ms: 0 })).toBe(EMPTY_SESSION);
  });

  it("never discards an existing later move when a full session is edited at an earlier time", () => {
    expect(sessionReducer(atCapacity,{type:"addMoves",moves:["U"],ms:1200})).toBe(atCapacity);
  });

  it("keeps all prior notation, times and confidences if a pasted batch exceeds remaining capacity", () => {
    const state={...atCapacity,moves:atCapacity.moves.slice(0,-1)};
    expect(sessionReducer(state,{type:"addMoves",moves:["U","U'"],ms:1200})).toBe(state);
  });

  it("allows exact-fit insertion, preserving each original record and time order", () => {
    const state={...atCapacity,moves:atCapacity.moves.slice(0,-2)};
    const next=sessionReducer(state,{type:"addMoves",moves:["U","U'"],ms:1200});
    expect(next.moves).toHaveLength(MAX_SESSION_MOVES);
    expect(next.moves.slice(2)).toEqual(state.moves);
    expect(next.moves.slice(0,2)).toEqual([
      {move:"U",startMs:1200,endMs:1200,confidence:1},
      {move:"U'",startMs:1200,endMs:1200,confidence:1}
    ]);
  });
});
