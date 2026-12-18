import { and, asc, eq, isNull, or, sql } from "drizzle-orm";
import { cfopAccounts, cfopDailyScrambles, cfopGroupMembers, cfopOhWeeklyResults } from "../../drizzle/schema";
import type { OhAttempt } from "../../shared/ohChallenge";
import { requireDb } from "./core";
import { effectiveAvatarUrl } from "./accountSelectors";

/** Scramble tuần lưu chung bảng với scramble hằng ngày, dưới mã riêng "oh-w1".."oh-w5" để không trùng với thử thách ngày. */
export const ohScrambleKey = (index: number) => `oh-w${index + 1}`;

export async function listOhWeekScrambles(weekStart: string) {
  const db = await requireDb();
  return db.select({ eventId: cfopDailyScrambles.eventId, scramble: cfopDailyScrambles.scramble }).from(cfopDailyScrambles)
    .where(and(eq(cfopDailyScrambles.dateKey, weekStart), sql`${cfopDailyScrambles.eventId} like 'oh-w%'`));
}

export async function insertOhWeekScramblesIfAbsent(weekStart: string, scrambles: readonly string[]) {
  const db = await requireDb();
  await db.insert(cfopDailyScrambles)
    .values(scrambles.map((scramble, index) => ({ dateKey: weekStart, eventId: ohScrambleKey(index), scramble })))
    .onDuplicateKeyUpdate({ set: { dateKey: weekStart } });
}

export type OhWeeklyRow = {
  accountId: number;
  displayName: string;
  avatarUrl: string | null;
  attempts: unknown;
  averageMs: number;
  bestMs: number;
};

export async function findOhWeeklyResult(weekStart: string, accountId: number) {
  const db = await requireDb();
  const [row] = await db.select().from(cfopOhWeeklyResults)
    .where(and(eq(cfopOhWeeklyResults.weekStart, weekStart), eq(cfopOhWeeklyResults.accountId, accountId))).limit(1);
  return row ?? null;
}

/** Nộp một lần mỗi tuần; trả về false nếu tuần này đã nộp rồi. */
export async function insertOhWeeklyResult(values: { accountId: number; weekStart: string; attempts: readonly OhAttempt[]; averageMs: number; bestMs: number }) {
  const db = await requireDb();
  try {
    await db.insert(cfopOhWeeklyResults).values({ ...values, attempts: [...values.attempts] });
    return true;
  } catch (error) {
    const { code, cause } = error as { code?: string; cause?: { code?: string } };
    if (code === "ER_DUP_ENTRY" || cause?.code === "ER_DUP_ENTRY") return false;
    throw error;
  }
}

const groupResults = (groupId: number, weekStart: string) =>
  and(eq(cfopOhWeeklyResults.weekStart, weekStart), eq(cfopGroupMembers.groupId, groupId), isNull(cfopAccounts.lockedAt));

/**
 * Bảng xếp hạng của một nhóm: đi theo chỉ mục (tuần, Ao5, lượt tốt nhất) rồi dò khoá chính thành viên nhóm,
 * nên chỉ đọc vừa đủ số dòng của một trang, nhóm đông mấy cũng vậy.
 */
export async function topGroupOhResults(groupId: number, weekStart: string, limit: number): Promise<OhWeeklyRow[]> {
  const db = await requireDb();
  return db.select({
    accountId: cfopOhWeeklyResults.accountId,
    displayName: cfopAccounts.displayName,
    avatarUrl: effectiveAvatarUrl,
    attempts: cfopOhWeeklyResults.attempts,
    averageMs: cfopOhWeeklyResults.averageMs,
    bestMs: cfopOhWeeklyResults.bestMs,
  }).from(cfopOhWeeklyResults)
    .innerJoin(cfopGroupMembers, eq(cfopGroupMembers.accountId, cfopOhWeeklyResults.accountId))
    .innerJoin(cfopAccounts, eq(cfopAccounts.id, cfopOhWeeklyResults.accountId))
    .where(groupResults(groupId, weekStart))
    .orderBy(asc(cfopOhWeeklyResults.averageMs), asc(cfopOhWeeklyResults.bestMs), asc(cfopOhWeeklyResults.accountId))
    .limit(limit);
}

export async function countGroupOhResults(groupId: number, weekStart: string) {
  const db = await requireDb();
  const [row] = await db.select({ n: sql<number>`count(*)` }).from(cfopOhWeeklyResults)
    .innerJoin(cfopGroupMembers, eq(cfopGroupMembers.accountId, cfopOhWeeklyResults.accountId))
    .innerJoin(cfopAccounts, eq(cfopAccounts.id, cfopOhWeeklyResults.accountId))
    .where(groupResults(groupId, weekStart));
  return Number(row?.n ?? 0);
}

/** Hạng của một kết quả trong nhóm: số người xếp trên cộng một. */
export async function groupOhRankOf(groupId: number, weekStart: string, mine: { accountId: number; averageMs: number; bestMs: number }) {
  const db = await requireDb();
  const r = cfopOhWeeklyResults;
  const [row] = await db.select({ n: sql<number>`count(*)` }).from(r)
    .innerJoin(cfopGroupMembers, eq(cfopGroupMembers.accountId, r.accountId))
    .innerJoin(cfopAccounts, eq(cfopAccounts.id, r.accountId))
    .where(and(groupResults(groupId, weekStart), or(
      sql`${r.averageMs} < ${mine.averageMs}`,
      and(eq(r.averageMs, mine.averageMs), sql`${r.bestMs} < ${mine.bestMs}`),
      and(eq(r.averageMs, mine.averageMs), eq(r.bestMs, mine.bestMs), sql`${r.accountId} < ${mine.accountId}`),
    )));
  return Number(row?.n ?? 0) + 1;
}
