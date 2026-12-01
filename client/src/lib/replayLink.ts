import { isTimerEventId, type TimerEventId } from "@/lib/timerEvents";
import type { SolvePenalty } from "@/lib/solveHistory";

export const MAX_REPLAY_SCRAMBLE = 800;
export const MAX_REPLAY_SOLUTION = 2500;
const SAFE_TEXT = /^[A-Za-z0-9'+\-(),/{}\s]+$/;

export type ReplayLink = {
  eventId: TimerEventId;
  scramble: string;
  solution: string;
  elapsedMs: number | null;
  penalty: SolvePenalty;
  /** "wca": lời giải viết theo khung WCA (scramble gốc, người giải tự xoay khi inspection), khối 3D không lật khung. */
  frame: "wca" | null;
};

const squash = (value: string) => value.replace(/\s+/g, " ").trim();

/** Link chia sẻ một lượt giải để người khác xem lại 3D: chỉ gồm event, scramble, solution, thời gian và phạt. */
export function buildReplayPath(entry: { eventId?: unknown; input: string; solution: string; elapsedMs: number; penalty: SolvePenalty; frame?: "wca" }) {
  const params = new URLSearchParams({
    event: isTimerEventId(entry.eventId) ? entry.eventId : "333",
    scramble: squash(entry.input),
    solution: squash(entry.solution),
    ms: String(Math.max(0, Math.round(entry.elapsedMs))),
  });
  if (entry.penalty !== "none") params.set("pen", entry.penalty);
  if (entry.frame === "wca") params.set("frame", "wca");
  return `/replay?${params.toString()}`;
}

export function parseReplayLink(search: string): ReplayLink | null {
  const params = new URLSearchParams(search);
  const eventId = params.get("event");
  const scramble = squash(params.get("scramble") ?? "");
  const solution = squash(params.get("solution") ?? "");
  if (!isTimerEventId(eventId) || !scramble || !solution) return null;
  if (scramble.length > MAX_REPLAY_SCRAMBLE || solution.length > MAX_REPLAY_SOLUTION) return null;
  if (!SAFE_TEXT.test(scramble) || !SAFE_TEXT.test(solution)) return null;
  const rawMs = params.get("ms");
  const ms = rawMs !== null && /^\d{1,8}$/.test(rawMs) ? Number(rawMs) : null;
  const pen = params.get("pen");
  return { eventId, scramble, solution, elapsedMs: ms, penalty: pen === "+2" || pen === "DNF" ? pen : "none", frame: params.get("frame") === "wca" ? "wca" : null };
}
