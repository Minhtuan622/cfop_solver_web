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
  /** Chỉ link dựng từ video mới mang nguồn này; link cũ không suy đoán nguồn. */
  source?: "video";
  /** "wca": lời giải viết theo khung WCA (scramble gốc, người giải tự xoay khi inspection), khối 3D không lật khung. */
  frame: "wca" | null;
  /** Lời giải kèm chú thích từng bước (`x' z' // inspection`), chỉ để hiển thị; null nếu link không có. */
  steps: string | null;
};

const squash = (value: string) => value.replace(/\s+/g, " ").trim();

/** Giữ xuống dòng và chú thích `//`, bỏ ký tự ngoài bộ ký tự an toàn của link. */
const cleanSteps = (value: string) =>
  value
    .split("\n")
    .map(line => line.replace(/[^A-Za-z0-9'+\-(),/{}\s]/g, "").replace(/[ \t]+/g, " ").trim())
    .filter(Boolean)
    .join("\n");

/** Link chia sẻ một lượt giải để người khác xem lại 3D: gồm event, scramble, solution, thời gian, phạt và tùy chọn nguồn video/khung/chú thích. */
export function buildReplayPath(entry: { eventId?: unknown; input: string; solution: string; elapsedMs: number; penalty: SolvePenalty; frame?: "wca"; steps?: string; source?: unknown }) {
  const params = new URLSearchParams({
    event: isTimerEventId(entry.eventId) ? entry.eventId : "333",
    scramble: squash(entry.input),
    solution: squash(entry.solution),
    ms: String(Math.max(0, Math.round(entry.elapsedMs))),
  });
  if (entry.penalty !== "none") params.set("pen", entry.penalty);
  if (entry.frame === "wca") params.set("frame", "wca");
  if (entry.eventId === "333" && entry.frame === "wca" && entry.source === "video") params.set("source", "video");
  const steps = entry.steps ? cleanSteps(entry.steps) : "";
  if (steps && steps.length <= MAX_REPLAY_SOLUTION) params.set("steps", steps);
  return `/replay?${params.toString()}`;
}

function parseSteps(raw: string | null) {
  if (!raw) return null;
  const steps = raw.replace(/\r/g, "").trim();
  return steps && steps.length <= MAX_REPLAY_SOLUTION && SAFE_TEXT.test(steps) ? steps : null;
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
  const frame = params.get("frame") === "wca" ? "wca" : null;
  return { eventId, scramble, solution, elapsedMs: ms, penalty: pen === "+2" || pen === "DNF" ? pen : "none", frame, steps: parseSteps(params.get("steps")),
    ...(eventId === "333" && frame === "wca" && params.get("source") === "video" ? { source: "video" as const } : {}),
  };
}
