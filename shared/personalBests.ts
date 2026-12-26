import { FEED_RECORD_EVENTS } from "./feed";
import type { TimerEventId } from "./timerEvents";
import { wcaAverage } from "./wcaAverage";

/** Bảng xếp hạng bạn bè dùng chung danh sách nội dung với PB tự đăng: không có FMC và MBLD. */
export const LEADERBOARD_EVENTS = FEED_RECORD_EVENTS;
export type LeaderboardEventId = (typeof LEADERBOARD_EVENTS)[number];
export const LEADERBOARD_TYPES = ["single", "average"] as const;
export type LeaderboardType = (typeof LEADERBOARD_TYPES)[number];

/** Trung bình trên bảng xếp hạng là ao5 kiểu WCA: bỏ lượt nhanh nhất và chậm nhất, hai DNF thì DNF. */
export const LEADERBOARD_AVERAGE_WINDOW = 5;

export function isLeaderboardEvent(value: unknown): value is LeaderboardEventId {
  return typeof value === "string" && (LEADERBOARD_EVENTS as readonly string[]).includes(value);
}

export type BestMark = { ms: number; sourceIds: string[] };
export type EventBests = { single: BestMark | null; average: BestMark | null };
export type StoredBests = Map<LeaderboardEventId, EventBests>;

type Solve = { id: string; createdAt: number; eventId: TimerEventId; time: number | null };

/** Phiên luyện mới có prefix ổn định: dù thiết bị khác thiếu metadata, lượt đó vẫn không phải PB. */
export const PRACTICE_SESSION_PREFIX = "practice:";
export const UNASSIGNED_PRACTICE_SESSION_ID = `${PRACTICE_SESSION_PREFIX}unassigned`;

/** Cả vết xoá phiên luyện cũ cũng bảo vệ lượt luyện từ thiết bị chưa đồng bộ. */
export function practiceSessionIds(sessions: unknown): Set<string> {
  const ids = new Set<string>();
  if (!Array.isArray(sessions)) return ids;
  for (const raw of sessions) {
    if (!raw || typeof raw !== "object") continue;
    const session = raw as { id?: unknown; kind?: unknown; deletedAt?: unknown };
    if (typeof session.id === "string" && session.kind === "practice") ids.add(session.id);
  }
  return ids;
}

export function isPracticeSessionId(sessionId: unknown, knownPracticeIds: ReadonlySet<string>): boolean {
  return typeof sessionId === "string" && (sessionId.startsWith(PRACTICE_SESSION_PREFIX) || knownPracticeIds.has(sessionId));
}

function asSolve(raw: unknown, belowFloor: (eventId: string, ms: number) => boolean): Solve | null | "deleted" {
  if (!raw || typeof raw !== "object") return null;
  const entry = raw as Record<string, unknown>;
  if (typeof entry.id !== "string" || !entry.id) return null;
  if (typeof entry.deletedAt === "number") return "deleted";
  const eventId = entry.eventId === undefined ? "333" : entry.eventId;
  if (!isLeaderboardEvent(eventId)) return null;
  if (entry.multiBlind || entry.fmc) return null;
  const elapsed = entry.elapsedMs;
  if (typeof elapsed !== "number" || !Number.isFinite(elapsed) || elapsed <= 0) return null;
  const createdAt = typeof entry.createdAt === "number" && Number.isFinite(entry.createdAt) ? entry.createdAt : 0;
  const penalty = entry.penalty;
  const time = penalty === "DNF" ? null : Math.round(elapsed + (penalty === "+2" ? 2000 : 0));
  // Lượt nhanh vô lý (gõ nhầm, nhập tay sai) thì bỏ hẳn, không cho lên bảng xếp hạng.
  if (time !== null && belowFloor(eventId, time)) return null;
  return { id: entry.id, createdAt, eventId, time };
}

/** Danh sách id của những lượt đã xoá (tombstone) và của những lượt còn trong lịch sử. */
export function timerEntryIds(timer: readonly unknown[]) {
  const live = new Set<string>();
  const deleted = new Set<string>();
  for (const raw of timer) {
    if (!raw || typeof raw !== "object") continue;
    const entry = raw as { id?: unknown; deletedAt?: unknown };
    if (typeof entry.id !== "string") continue;
    (typeof entry.deletedAt === "number" ? deleted : live).add(entry.id);
  }
  return { live, deleted };
}

/** Kỷ lục single và ao5 của từng nội dung, chỉ tính trên lịch sử đang có. */
export function computeBests(timer: readonly unknown[], belowFloor: (eventId: string, ms: number) => boolean, sessions?: unknown): StoredBests {
  const byEvent = new Map<LeaderboardEventId, Solve[]>();
  const practice = practiceSessionIds(sessions);
  for (const raw of timer) {
    const sessionId = raw && typeof raw === "object" ? (raw as { sessionId?: unknown }).sessionId : undefined;
    if (isPracticeSessionId(sessionId, practice)) continue;
    const solve = asSolve(raw, belowFloor);
    if (!solve || solve === "deleted") continue;
    const list = byEvent.get(solve.eventId as LeaderboardEventId) ?? [];
    list.push(solve);
    byEvent.set(solve.eventId as LeaderboardEventId, list);
  }
  const result: StoredBests = new Map();
  for (const [eventId, solves] of byEvent) {
    solves.sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
    let single: BestMark | null = null;
    for (const solve of solves) {
      if (solve.time !== null && (!single || solve.time < single.ms)) single = { ms: solve.time, sourceIds: [solve.id] };
    }
    let best: BestMark | null = null;
    for (let start = 0; start + LEADERBOARD_AVERAGE_WINDOW <= solves.length; start += 1) {
      const window = solves.slice(start, start + LEADERBOARD_AVERAGE_WINDOW);
      const value = wcaAverage(window.map(solve => solve.time));
      if (value !== null && (!best || value < best.ms)) best = { ms: value, sourceIds: window.map(solve => solve.id) };
    }
    if (single || best) result.set(eventId, { single, average: best });
  }
  return result;
}

/**
 * Gộp kỷ lục vừa tính với kỷ lục đã lưu. Lịch sử chỉ giữ 10.000 lượt gần nhất, nên kỷ lục cũ được
 * giữ lại khi mọi lượt tạo ra nó đã trôi khỏi lịch sử (không còn, cũng không bị xoá) và nó vẫn tốt hơn.
 * Còn lượt nào đó vẫn nằm trong lịch sử hoặc đã bị xoá thì lấy kết quả vừa tính, để sửa hay xoá lượt giải có tác dụng.
 */
export function mergeBestMark(stored: BestMark | null, computed: BestMark | null, ids: { live: Set<string>; deleted: Set<string> }): BestMark | null {
  if (!stored) return computed;
  const rolledOff = stored.sourceIds.length > 0 && stored.sourceIds.every(id => !ids.live.has(id) && !ids.deleted.has(id));
  if (!rolledOff) return computed;
  if (!computed || stored.ms <= computed.ms) return stored;
  return computed;
}
