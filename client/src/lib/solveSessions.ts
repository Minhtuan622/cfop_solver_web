import { z } from "zod";
import { isPracticeSessionId, practiceSessionIds, PRACTICE_SESSION_PREFIX, UNASSIGNED_PRACTICE_SESSION_ID } from "@shared/personalBests";
import { readStoredJson, writeStoredValue } from "./browserStorage";
import { notifyCfopCloudStateChanged } from "./cloudSyncSignal";
import { normalizeTimerEventId, type TimerEventId } from "./timerEvents";
import type { SolveHistoryEntry } from "./solveHistory";

/** Id đại diện cho phiên "Mặc định" của mỗi event: các lượt không có `sessionId`. */
export const DEFAULT_SESSION_ID = "default";
export const MAX_SESSIONS = 100;
export const MAX_SESSION_NAME = 40;
const KEY = "cfop-solve-sessions-v1";

export type SolveSessionKind = "normal" | "practice";

/**
 * Phiên là một nhóm lượt giải của một event, như phiên trong csTimer.
 * `practice` là phiên luyện (OLL, PLL…): không tính vào hồ sơ, kỷ lục hay so sánh với WCA.
 */
export type SolveSession = {
  id: string;
  name: string;
  eventId: TimerEventId;
  kind: SolveSessionKind;
  createdAt: number;
  deletedAt?: number;
  updatedAt?: number;
};

const sessionSchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().transform(value => value.trim().slice(0, MAX_SESSION_NAME)).pipe(z.string().min(1)),
  eventId: z.unknown().transform(value => normalizeTimerEventId(value)),
  kind: z.enum(["normal", "practice"]).catch("normal"),
  createdAt: z.number().finite().catch(() => Date.now()),
  deletedAt: z.number().finite().min(0).optional().catch(undefined),
  updatedAt: z.number().finite().min(0).optional().catch(undefined),
});

export function normalizeSessions(raw: unknown): SolveSession[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const sessions: SolveSession[] = [];
  for (const item of raw) {
    const parsed = sessionSchema.safeParse(item);
    if (!parsed.success || parsed.data.id === DEFAULT_SESSION_ID || seen.has(parsed.data.id)) continue;
    seen.add(parsed.data.id);
    sessions.push(parsed.data as SolveSession);
  }
  return sessions.slice(0, MAX_SESSIONS * 2);
}

/** Mọi phiên đang lưu, gồm cả phiên đã xoá (tombstone) để đồng bộ giữa các thiết bị. */
export function readStoredSessions(): SolveSession[] {
  return normalizeSessions(readStoredJson<unknown>(KEY, []));
}

export function readSessions(): SolveSession[] {
  return readStoredSessions().filter(session => !session.deletedAt);
}

export function writeSessions(sessions: readonly SolveSession[]): boolean {
  const live = sessions.filter(session => !session.deletedAt).slice(0, MAX_SESSIONS);
  const tombstones = sessions.filter(session => session.deletedAt).slice(0, MAX_SESSIONS);
  if (!writeStoredValue(KEY, JSON.stringify([...live, ...tombstones]))) return false;
  notifyCfopCloudStateChanged();
  return true;
}

/** Đưa lại các phiên có trong file sao lưu mà máy này không còn; phiên đang có thì giữ tên hiện tại. */
export function restoreSessions(raw: unknown) {
  const local = readStoredSessions();
  const added = normalizeSessions(raw).filter(session => !session.deletedAt && !local.some(item => item.id === session.id && !item.deletedAt));
  if (added.length) writeSessions([...local.filter(item => !added.some(session => session.id === item.id)), ...added]);
}

export function sessionsForEvent(sessions: readonly SolveSession[], eventId: TimerEventId) {
  return sessions.filter(session => !session.deletedAt && session.eventId === eventId);
}

export class SessionCreationError extends Error {
  constructor(readonly reason: "limit" | "storage") {
    super(reason === "limit" ? "Session limit reached" : "Could not save the session");
    this.name = "SessionCreationError";
  }
}

export function createSession(input: { name: string; eventId: TimerEventId; kind?: SolveSessionKind }): SolveSession {
  const stored = readStoredSessions();
  // Không trả một ID không tồn tại (đặc biệt là phiên luyện, vì lượt luyện sẽ thành PB thường).
  if (stored.filter(session => !session.deletedAt).length >= MAX_SESSIONS) throw new SessionCreationError("limit");
  const kind = input.kind ?? "normal";
  const id = `${kind === "practice" ? PRACTICE_SESSION_PREFIX : ""}${crypto.randomUUID()}`;
  const session = sessionSchema.parse({ id, name: input.name, eventId: input.eventId, kind, createdAt: Date.now() }) as SolveSession;
  if (!writeSessions([...stored, session])) throw new SessionCreationError("storage");
  return session;
}

/** Chỉ dùng khi đang ghi một lượt luyện. Nếu metadata vừa biến mất thì giữ dấu phân loại thay vì chuyển vào PB thường. */
export function practiceSessionIdForSave(sessionId: string | undefined, sessions: readonly SolveSession[]): string {
  return sessionId && isPracticeSessionId(sessionId, practiceSessionIds(sessions)) ? sessionId : UNASSIGNED_PRACTICE_SESSION_ID;
}

export function renameSession(id: string, name: string) {
  const trimmed = name.trim().slice(0, MAX_SESSION_NAME);
  if (!trimmed) return readSessions();
  const next = readStoredSessions().map(session => (session.id === id && !session.deletedAt ? { ...session, name: trimmed, updatedAt: Date.now() } : session));
  if (!writeSessions(next)) throw new SessionCreationError("storage");
  return next.filter(session => !session.deletedAt);
}

/** Xoá phiên (tombstone). Việc chuyển các lượt giải sang phiên khác do `reassignSolveSession` đảm nhiệm. */
export function removeSession(id: string) {
  const next = readStoredSessions().map(session => (session.id === id && !session.deletedAt ? { ...session, deletedAt: Date.now() } : session));
  if (!writeSessions(next)) throw new SessionCreationError("storage");
  return next.filter(session => !session.deletedAt);
}

/** Phiên của một lượt giải; id không còn tồn tại (đã xoá, chưa đồng bộ) được coi là Mặc định. */
export function entrySessionId(entry: Pick<SolveHistoryEntry, "sessionId">, sessions: readonly SolveSession[]) {
  if (!entry.sessionId) return DEFAULT_SESSION_ID;
  return sessions.some(session => session.id === entry.sessionId && !session.deletedAt) ? entry.sessionId : DEFAULT_SESSION_ID;
}

export function filterBySession(entries: readonly SolveHistoryEntry[], sessionId: string, sessions: readonly SolveSession[]) {
  return entries.filter(entry => entrySessionId(entry, sessions) === sessionId);
}

/** Các lượt tính vào thống kê chính thức: bỏ lượt thuộc phiên luyện. */
export function competitiveEntries(entries: readonly SolveHistoryEntry[], sessions: readonly SolveSession[]) {
  const practice = practiceSessionIds(sessions);
  return entries.filter(entry => !isPracticeSessionId(entry.sessionId, practice));
}

/** Gộp danh sách phiên giữa hai thiết bị: theo id, tombstone thắng, còn lại lấy bản mới tạo hơn. */
export function mergeSessions(local: readonly SolveSession[], remote: readonly SolveSession[], preferLocal: boolean): SolveSession[] {
  const byId = new Map<string, SolveSession>();
  for (const session of remote) byId.set(session.id, session);
  for (const session of local) {
    const existing = byId.get(session.id);
    if (!existing) {
      byId.set(session.id, session);
      continue;
    }
    if (session.deletedAt || existing.deletedAt) {
      byId.set(session.id, (session.deletedAt ?? 0) >= (existing.deletedAt ?? 0) && session.deletedAt ? session : existing.deletedAt ? existing : session);
      continue;
    }
    const edited = (session.updatedAt ?? 0) - (existing.updatedAt ?? 0);
    byId.set(session.id, edited > 0 || (edited === 0 && preferLocal) ? session : existing);
  }
  const all = Array.from(byId.values()).sort((left, right) => left.createdAt - right.createdAt);
  return [...all.filter(session => !session.deletedAt).slice(0, MAX_SESSIONS), ...all.filter(session => session.deletedAt).slice(-MAX_SESSIONS)];
}
