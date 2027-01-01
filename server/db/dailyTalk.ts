import { and, count, desc, eq, isNull, sql } from "drizzle-orm";
import { cfopAccounts, cfopDailyComments, cfopDailyResults } from "../../drizzle/schema";
import { requireDb } from "./core";
import { effectiveAvatarUrl } from "./accountSelectors";
import { blockedEitherWay } from "./feed";

/** Số câu mới nhất đọc mỗi lần; một ngày một nội dung hiếm khi vượt quá. */
export const DAILY_TALK_LIMIT = 100;

/** Những câu người xem thấy được: chưa bị ẩn, người viết chưa bị khoá và không chặn nhau với mình. */
function visibleTalk(viewerId: number, dateKey: string, eventId: string) {
  return and(
    eq(cfopDailyComments.dateKey, dateKey),
    eq(cfopDailyComments.eventId, eventId),
    isNull(cfopDailyComments.hiddenAt),
    isNull(cfopAccounts.lockedAt),
    sql`not ${blockedEitherWay(viewerId, cfopAccounts.id)}`,
  );
}

export async function countDailyTalk(viewerId: number, dateKey: string, eventId: string) {
  const db = await requireDb();
  const [row] = await db
    .select({ value: count() })
    .from(cfopDailyComments)
    .innerJoin(cfopAccounts, eq(cfopAccounts.id, cfopDailyComments.accountId))
    .where(visibleTalk(viewerId, dateKey, eventId));
  return row?.value ?? 0;
}

/** Cũ trước, mới sau, kèm thời gian người viết đã nộp cho scramble đó. */
export async function listDailyTalk(viewerId: number, dateKey: string, eventId: string) {
  const db = await requireDb();
  const rows = await db
    .select({
      id: cfopDailyComments.id,
      accountId: cfopDailyComments.accountId,
      content: cfopDailyComments.content,
      createdAt: cfopDailyComments.createdAt,
      displayName: cfopAccounts.displayName,
      avatarUrl: effectiveAvatarUrl,
      elapsedMs: cfopDailyResults.elapsedMs,
      penalty: cfopDailyResults.penalty,
    })
    .from(cfopDailyComments)
    .innerJoin(cfopAccounts, eq(cfopAccounts.id, cfopDailyComments.accountId))
    .leftJoin(cfopDailyResults, and(
      eq(cfopDailyResults.accountId, cfopDailyComments.accountId),
      eq(cfopDailyResults.dateKey, cfopDailyComments.dateKey),
      eq(cfopDailyResults.eventId, cfopDailyComments.eventId),
    ))
    .where(visibleTalk(viewerId, dateKey, eventId))
    .orderBy(desc(cfopDailyComments.id))
    .limit(DAILY_TALK_LIMIT);
  return rows.reverse();
}

export async function insertDailyTalk(values: { accountId: number; dateKey: string; eventId: string; content: string }) {
  const db = await requireDb();
  await db.insert(cfopDailyComments).values(values);
}

export async function findDailyTalk(id: number) {
  const db = await requireDb();
  const [row] = await db.select().from(cfopDailyComments).where(eq(cfopDailyComments.id, id)).limit(1);
  return row ?? null;
}

/** Chỉ xoá được câu của chính mình. */
export async function deleteDailyTalk(accountId: number, id: number) {
  const db = await requireDb();
  const [result] = await db.delete(cfopDailyComments).where(and(eq(cfopDailyComments.id, id), eq(cfopDailyComments.accountId, accountId)));
  return result.affectedRows > 0;
}
