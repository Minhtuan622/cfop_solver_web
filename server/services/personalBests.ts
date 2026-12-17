import { computeBests, mergeBestMark, timerEntryIds, type StoredBests } from "../../shared/personalBests";
import { accountsWithStaleBests, getStoredBests, replaceStoredBests } from "../db";
import { isBelowHardFloor } from "./competitionIntegrity";

function timerOf(payload: unknown): unknown[] {
  const timer = payload && typeof payload === "object" ? (payload as { timer?: unknown }).timer : null;
  return Array.isArray(timer) ? timer : [];
}

/** Tính lại kỷ lục của một tài khoản từ bản cloud state vừa lưu. */
export async function syncPersonalBests(accountId: number, payload: unknown, revision: number) {
  const timer = timerOf(payload);
  const computed = computeBests(timer, isBelowHardFloor);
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
