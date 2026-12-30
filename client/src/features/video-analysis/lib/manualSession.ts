import { z } from "zod";
import { applyFastMoves, invertAlgorithm, isSolvedAnyOrientation, parseFastMoves, simplifyCanonicalFastMoves, stateFromScramble } from "@/lib/fastCube";
import { toCenterFixedMoves } from "./frameConvert";
import {
  checkReconstruction,
  MOVE_TOKEN_PATTERN,
  reconstructedMoveSchema,
  solveStartState,
  type ReconstructedMove,
  type VideoReconstruction,
} from "./reconstruction";

/** Phiên dựng tay: scramble, hướng cầm, hai mốc bắt đầu/kết thúc trên video và các move kèm thời điểm. */
export type ManualSession = {
  scramble: string;
  inspection: string;
  startMs: number | null;
  endMs: number | null;
  moves: ReconstructedMove[];
};

export const EMPTY_SESSION: ManualSession = { scramble: "", inspection: "z2", startMs: null, endMs: null, moves: [] };

const MAX_SESSION_SCRAMBLE_CHARS = 400;

export const manualSessionSchema = z.object({
  scramble: z.string().max(MAX_SESSION_SCRAMBLE_CHARS),
  inspection: z.string().regex(/^(?:[xyz](?:2|')?(?: [xyz](?:2|')?)*)?$/),
  startMs: z.number().finite().nonnegative().nullable(),
  endMs: z.number().finite().nonnegative().nullable(),
  moves: z.array(reconstructedMoveSchema).max(400),
});

/** The blind reader's scramble is inferred by inverting its logged moves.
 * A long inverse may have a short equivalent notation; change only this
 * inferred setup, never the original logged turns, timing or confidence.
 * Keep the existing rejection path for any other input, including an empty
 * or still-too-long result. */
export function compactInferredScramble(scramble: string, moves: readonly ReconstructedMove[]): string {
  if (scramble.length <= MAX_SESSION_SCRAMBLE_CHARS || !moves.length ||
    moves.length > MAX_SESSION_MOVES || scramble.length > 3 * MAX_SESSION_MOVES - 1) return scramble;
  const tokens = moves.map(item => item.move);
  if (!tokens.every(move => MOVE_TOKEN_PATTERN.test(move)) ||
    invertAlgorithm(tokens.join(" ")) !== scramble) return scramble;
  const compact = simplifyCanonicalFastMoves(scramble.split(" ")).join(" ");
  if (!compact || compact.length > MAX_SESSION_SCRAMBLE_CHARS) return scramble;
  // Exact 54-sticker equality includes the six centers; merely ending in
  // some solved orientation or matching visible faces is insufficient.
  return stateFromScramble(compact) === stateFromScramble(scramble) ? compact : scramble;
}

/** Manual capture has no known scramble. Keep its inferred setup within the
 * same restoration contract while retaining the original move evidence. */
export function inferManualSession(session: ManualSession): ManualSession | null {
  if (!session.moves.length) return session;
  try {
    const scramble = compactInferredScramble(invertAlgorithm(session.moves.map(x => x.move).join(" ")), session.moves);
    const next = { ...session, scramble, inspection: "", startMs: session.moves[0].startMs, endMs: session.moves.at(-1)!.endMs };
    return manualSessionSchema.safeParse(next).success ? next : null;
  } catch {
    return null;
  }
}

export type SessionAction =
  | { type: "setScramble"; scramble: string }
  | { type: "setInspection"; inspection: string }
  | { type: "markStart"; ms: number }
  | { type: "markEnd"; ms: number }
  | { type: "addMoves"; moves: readonly string[]; ms: number }
  | { type: "editMove"; index: number; move: string }
  | { type: "retimeMove"; index: number; ms: number }
  | { type: "markMovePoint"; index: number; ms: number }
  | { type: "removeMove"; index: number }
  | { type: "removeLast" }
  | { type: "clearMoves" }
  | { type: "load"; session: ManualSession };

const manualMove = (move: string, ms: number): ReconstructedMove => ({ move, startMs: ms, endMs: ms, confidence: 1 });

function insertionIndex(moves: readonly ReconstructedMove[], ms: number): number {
  let index = moves.length;
  while (index > 0 && moves[index - 1].endMs > ms) index -= 1;
  return index;
}

/** A review marker changes one point, not notation order or measured turn duration. */
export function movePointAllowed(
  moves: readonly ReconstructedMove[], marks: Pick<ManualSession, "startMs" | "endMs">,
  index: number, ms: number,
): boolean {
  if (!moves[index] || !Number.isFinite(ms) || ms < 0) return false;
  const point = Math.round(ms);
  const previous = moves[index - 1];
  const next = moves[index + 1];
  return (marks.startMs === null || point >= marks.startMs) &&
    (marks.endMs === null || point <= marks.endMs) &&
    (!previous || point > previous.endMs) &&
    (!next || (point <= next.startMs && point < next.endMs));
}

export function sessionReducer(state: ManualSession, action: SessionAction): ManualSession {
  switch (action.type) {
    case "setScramble":
      return { ...state, scramble: action.scramble };
    case "setInspection":
      return { ...state, inspection: action.inspection };
    case "markStart":
      return { ...state, startMs: Math.max(0, Math.round(action.ms)) };
    case "markEnd":
      return { ...state, endMs: Math.max(0, Math.round(action.ms)) };
    case "addMoves": {
      // Reject the whole batch at capacity: truncating after an earlier
      // insertion would silently discard already-recorded later moves.
      if (!action.moves.length || state.moves.length + action.moves.length > MAX_SESSION_MOVES) return state;
      const ms = Math.max(0, Math.round(action.ms));
      const at = insertionIndex(state.moves, ms);
      const added = action.moves.map(move => manualMove(move, ms));
      return { ...state, moves: [...state.moves.slice(0, at), ...added, ...state.moves.slice(at)] };
    }
    case "editMove":
      if (!state.moves[action.index] || state.moves[action.index].move === action.move) return state;
      return {
        ...state,
        moves: state.moves.map((item, index) => (index === action.index ? { ...item, move: action.move } : item)),
      };
    case "retimeMove": {
      const target = state.moves[action.index];
      if (!target) return state;
      const ms = Math.max(0, Math.round(action.ms));
      const rest = state.moves.filter((_, index) => index !== action.index);
      const at = insertionIndex(rest, ms);
      return { ...state, moves: [...rest.slice(0, at), { ...target, startMs: ms, endMs: ms }, ...rest.slice(at)] };
    }
    case "markMovePoint": {
      if (!movePointAllowed(state.moves, state, action.index, action.ms)) return state;
      const point = Math.round(action.ms);
      const target = state.moves[action.index];
      if (target.startMs === point && target.endMs === point) return state;
      return { ...state, moves: state.moves.map((item, index) =>
        index === action.index ? { ...item, startMs: point, endMs: point } : item) };
    }
    case "removeMove":
      return { ...state, moves: state.moves.filter((_, index) => index !== action.index) };
    case "removeLast":
      return { ...state, moves: state.moves.slice(0, -1) };
    case "clearMoves":
      return { ...state, moves: [] };
    case "load":
      return action.session;
  }
}

export type SessionView = {
  /** `states[i]` là khối sau `i` move đầu; `states[0]` là lúc bắt đầu giải (đã áp hướng cầm). */
  states: string[];
  scrambleValid: boolean;
  solved: boolean;
};

/** Trạng thái khối sau từng move của phiên; scramble hoặc move không đọc được thì `scrambleValid` là false. */
export function viewSession(session: ManualSession): SessionView {
  let start: string;
  try {
    start = solveStartState(session.scramble, session.inspection);
  } catch {
    return { states: [], scrambleValid: false, solved: false };
  }
  const states = [start];
  let current = start;
  for (const item of session.moves) {
    try {
      current = applyFastMoves(current, item.move);
    } catch {
      break;
    }
    states.push(current);
  }
  return {
    states,
    scrambleValid: true,
    solved: states.length === session.moves.length + 1 && isSolvedAnyOrientation(states.at(-1)!),
  };
}

export function scrambleProblem(scramble: string): "empty" | "unsupported" | null {
  if (!scramble.trim()) return "empty";
  try {
    solveStartState(scramble, "");
    return parseFastMoves(scramble).length ? null : "empty";
  } catch {
    return "unsupported";
  }
}

export function toReconstruction(session: ManualSession): VideoReconstruction {
  return { version: 1, scramble: session.scramble, inspection: session.inspection, moves: session.moves, producer: "manual" };
}

export function sessionFromReconstruction(
  reconstruction: VideoReconstruction,
  marks: { startMs: number | null; endMs: number | null } = { startMs: null, endMs: null }
): ManualSession {
  return {
    scramble: reconstruction.scramble,
    inspection: reconstruction.inspection,
    startMs: marks.startMs,
    endMs: marks.endMs,
    moves: reconstruction.moves,
  };
}

export type SessionIssue =
  | "scrambleMissing"
  | "scrambleUnsupported"
  | "marksMissing"
  | "marksOrder"
  | "noMoves"
  | "notSolved"
  | "movesOutsideMarks"
  | "tooManyMoves";

export const MAX_SESSION_MOVES = 400;

/** Những gì còn thiếu hoặc sai trước khi lưu được; rỗng nghĩa là lưu được. `movesOutsideMarks` chỉ là cảnh báo. */
export function sessionIssues(session: ManualSession): SessionIssue[] {
  const issues: SessionIssue[] = [];
  const problem = scrambleProblem(session.scramble);
  if (problem === "empty") issues.push("scrambleMissing");
  if (problem === "unsupported") issues.push("scrambleUnsupported");
  if (session.startMs === null || session.endMs === null) issues.push("marksMissing");
  else if (!Number.isFinite(session.startMs) || !Number.isFinite(session.endMs) ||
    session.startMs < 0 || session.endMs - session.startMs < 1) issues.push("marksOrder");
  if (!session.moves.length) issues.push("noMoves");
  if (session.moves.length > MAX_SESSION_MOVES) issues.push("tooManyMoves");
  else if (!problem && session.moves.length && (toCenterFixedMoves(session.inspection, session.moves.map(item => item.move))?.length ?? 0) > MAX_SESSION_MOVES)
    issues.push("tooManyMoves");
  if (!problem && session.moves.length && !checkReconstruction(session).valid) issues.push("notSolved");
  if (
    session.startMs !== null &&
    session.endMs !== null &&
    session.moves.some(item => item.startMs < session.startMs! || item.endMs > session.endMs!)
  )
    issues.push("movesOutsideMarks");
  return issues;
}

export const BLOCKING_ISSUES: ReadonlySet<SessionIssue> = new Set(["scrambleMissing", "scrambleUnsupported", "marksMissing", "marksOrder", "noMoves", "notSolved", "tooManyMoves"]);
