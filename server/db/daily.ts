import { and, desc, eq, gte, lte } from "drizzle-orm";
import { cfopAccounts, cfopDailyResults, cfopDailyScrambles } from "../../drizzle/schema";
import { requireDb } from "./core";

export type DailyResultInput = {
  accountId: number;
  dateKey: string;
  eventId: string;
  elapsedMs: number;
  penalty: "none" | "+2" | "DNF";
  flags: string;
};

export async function insertDailyResult(input: DailyResultInput) {
  const db = await requireDb();
  await db.insert(cfopDailyResults).values(input);
}

export async function findDailyResult(accountId: number, dateKey: string, eventId: string) {
  const db = await requireDb();
  const [row] = await db
    .select()
    .from(cfopDailyResults)
    .where(and(eq(cfopDailyResults.accountId, accountId), eq(cfopDailyResults.dateKey, dateKey), eq(cfopDailyResults.eventId, eventId)))
    .limit(1);
  return row ?? null;
}

/** Kết quả của một ngày/event kèm tên người chơi; sắp xếp xếp hạng được làm ở tầng router. */
export async function listDailyResults(dateKey: string, eventId: string, limit = 500) {
  const db = await requireDb();
  return db
    .select({
      accountId: cfopDailyResults.accountId,
      displayName: cfopAccounts.displayName,
      avatarUrl: cfopAccounts.avatarUrl,
      elapsedMs: cfopDailyResults.elapsedMs,
      penalty: cfopDailyResults.penalty,
      flags: cfopDailyResults.flags,
    })
    .from(cfopDailyResults)
    .innerJoin(cfopAccounts, eq(cfopDailyResults.accountId, cfopAccounts.id))
    .where(and(eq(cfopDailyResults.dateKey, dateKey), eq(cfopDailyResults.eventId, eventId)))
    .orderBy(cfopDailyResults.elapsedMs)
    .limit(limit);
}

/** Mọi kết quả của một tài khoản, mới nhất trước: dùng cho streak và lịch sử gần đây. */
export async function listAccountDailyResults(accountId: number, limit = 400) {
  const db = await requireDb();
  return db
    .select({ dateKey: cfopDailyResults.dateKey, eventId: cfopDailyResults.eventId, elapsedMs: cfopDailyResults.elapsedMs, penalty: cfopDailyResults.penalty })
    .from(cfopDailyResults)
    .where(eq(cfopDailyResults.accountId, accountId))
    .orderBy(desc(cfopDailyResults.dateKey))
    .limit(limit);
}

export async function findDailyScramble(dateKey: string, eventId: string) {
  const db = await requireDb();
  const [row] = await db
    .select({ scramble: cfopDailyScrambles.scramble })
    .from(cfopDailyScrambles)
    .where(and(eq(cfopDailyScrambles.dateKey, dateKey), eq(cfopDailyScrambles.eventId, eventId)))
    .limit(1);
  return row?.scramble ?? null;
}

/** Lưu scramble của ngày; nếu máy chủ khác đã lưu trước thì giữ bản đó (ràng buộc duy nhất). */
export async function insertDailyScrambleIfAbsent(dateKey: string, eventId: string, scramble: string) {
  const db = await requireDb();
  await db.insert(cfopDailyScrambles).values({ dateKey, eventId, scramble }).onDuplicateKeyUpdate({ set: { dateKey } });
}

/** Kết quả của nhiều ngày liên tiếp (dùng cho bảng xếp hạng tuần). */
export async function listDailyResultsBetween(fromKey: string, toKey: string, eventId: string, limit = 2000) {
  const db = await requireDb();
  return db
    .select({
      accountId: cfopDailyResults.accountId,
      displayName: cfopAccounts.displayName,
      avatarUrl: cfopAccounts.avatarUrl,
      dateKey: cfopDailyResults.dateKey,
      elapsedMs: cfopDailyResults.elapsedMs,
      penalty: cfopDailyResults.penalty,
    })
    .from(cfopDailyResults)
    .innerJoin(cfopAccounts, eq(cfopDailyResults.accountId, cfopAccounts.id))
    .where(and(gte(cfopDailyResults.dateKey, fromKey), lte(cfopDailyResults.dateKey, toKey), eq(cfopDailyResults.eventId, eventId)))
    .limit(limit);
}

/** Các ngày (khoá ngày thử thách) tài khoản đã nộp kết quả, gần nhất trước, không trùng. */
export async function listAccountDailyDateKeys(accountId: number, limit = 400) {
  const db = await requireDb();
  const rows = await db
    .selectDistinct({ dateKey: cfopDailyResults.dateKey })
    .from(cfopDailyResults)
    .where(eq(cfopDailyResults.accountId, accountId))
    .orderBy(desc(cfopDailyResults.dateKey))
    .limit(limit);
  return rows.map(row => row.dateKey);
}
