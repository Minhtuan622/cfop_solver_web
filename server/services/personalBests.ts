import { computeBests, mergeBestMark, timerEntryIds, type LeaderboardEventId, type LeaderboardType, type StoredBests } from "../../shared/personalBests";
import { accountsWithStaleBests, getStoredBests, listBestsFor, replaceStoredBests, type SocialPerson } from "../db";
import { isBelowHardFloor } from "./competitionIntegrity";

function timerOf(payload: unknown): unknown[] {
  const timer = payload && typeof payload === "object" ? (payload as { timer?: unknown }).timer : null;
  return Array.isArray(timer) ? timer : [];
}

/** Tính lại kỷ lục của một tài khoản từ bản cloud state vừa lưu. */
export async function syncPersonalBests(accountId: number, payload: unknown, revision: number) {
  const timer = timerOf(payload);
  const sessions = payload && typeof payload === "object" ? (payload as { sessions?: unknown }).sessions : null;
  const computed = computeBests(timer, isBelowHardFloor, sessions);
  const stored = await getStoredBests(accountId);
  const ids = timerEntryIds(timer);
  const merged: StoredBests = new Map();
  for (const eventId of new Set([...stored.keys(), ...computed.keys()])) {
    const before = stored.get(eventId);
    const now = computed.get(eventId);
    const single = mergeBestMark(before?.single ?? null, now?.single ?? null, ids);
    const average = mergeBestMark(before?.average ?? null, now?.average ?? null, ids);
    if (single || average) merged.set(eventId, { single, average });
  }
  await replaceStoredBests(accountId, merged, revision);
}

/** Lần đầu xem bảng xếp hạng sau khi ra tính năng: tính bù cho những người chưa đồng bộ lại. */
export async function refreshStaleBests(accountIds: readonly number[], limit = 25) {
  const stale = await accountsWithStaleBests(accountIds, limit);
  for (const row of stale) {
    try {
      await syncPersonalBests(row.accountId, row.payload, row.revision);
    } catch (error) {
      console.warn("[personalBests] refresh failed", row.accountId, error);
    }
  }
}

export type LeaderboardRow = { rank: number; person: SocialPerson; valueMs: number; isMe: boolean };

/**
 * Xếp hạng một nhóm người theo kỷ lục single hoặc ao5 của một nội dung. Ai chưa có kỷ lục,
 * hay chặn mọi người xem hoạt động (trừ chính người xem), thì không có trong bảng.
 * Bằng nhau thì cùng hạng.
 */
export async function rankPeople(viewerId: number, people: ReadonlyMap<number, SocialPerson>, eventId: LeaderboardEventId, type: LeaderboardType) {
  const ids = [...people.keys()];
  await refreshStaleBests(ids);
  const bests = await listBestsFor(viewerId, ids, eventId);
  const scored = bests
    .map(row => ({ accountId: row.accountId, valueMs: type === "single" ? row.singleMs : row.averageMs }))
    .filter((row): row is { accountId: number; valueMs: number } => row.valueMs !== null && people.has(row.accountId))
    .sort((a, b) => a.valueMs - b.valueMs || a.accountId - b.accountId);
  const rows: LeaderboardRow[] = [];
  scored.forEach((row, index) => {
    const previous = rows[index - 1];
    const rank = previous && previous.valueMs === row.valueMs ? previous.rank : index + 1;
    rows.push({ rank, person: people.get(row.accountId)!, valueMs: row.valueMs, isMe: row.accountId === viewerId });
  });
  return rows;
}
