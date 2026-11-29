import { and, desc, eq } from "drizzle-orm";
import { cfopAccounts, cfopDailyResults } from "../../drizzle/schema";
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
