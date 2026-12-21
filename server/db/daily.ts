import { and, asc, count, desc, eq, gte, inArray, lt, lte, or, sql } from "drizzle-orm";
import { cfopAccounts, cfopDailyResults, cfopDailyScrambles, cfopDailyWeekBests } from "../../drizzle/schema";
import { requireDb } from "./core";
import { effectiveAvatarUrl } from "./accountSelectors";

/** Giống cột sinh `effectiveMs`: DNF là số nguyên 32-bit lớn nhất để luôn xếp cuối. */
export const DAILY_DNF_MS = 2_147_483_647;

export function dailyRankMs(elapsedMs: number, penalty: "none" | "+2" | "DNF") {
  if (penalty === "DNF") return DAILY_DNF_MS;
  return penalty === "+2" ? elapsedMs + 2_000 : elapsedMs;
}

export type DailyResultInput = {
  accountId: number;
  dateKey: string;
  eventId: string;
  elapsedMs: number;
  penalty: "none" | "+2" | "DNF";
  flags: string;
};

/** Lưu kết quả và cập nhật thành tích tốt nhất của tuần trong cùng một giao dịch. */
export async function insertDailyResult(input: DailyResultInput & { weekStart: string }) {
  const db = await requireDb();
  const { weekStart, ...row } = input;
  const rankMs = dailyRankMs(row.elapsedMs, row.penalty);
  await db.transaction(async tx => {
    await tx.insert(cfopDailyResults).values(row);
    await tx
      .insert(cfopDailyWeekBests)
      .values({ accountId: row.accountId, weekStart, eventId: row.eventId, bestMs: rankMs, days: 1 })
      .onDuplicateKeyUpdate({ set: { bestMs: sql`least(${cfopDailyWeekBests.bestMs}, ${rankMs})`, days: sql`${cfopDailyWeekBests.days} + 1` } });
  });
}

/** Kết quả của tài khoản cho mọi nội dung trong một ngày (một truy vấn thay cho mỗi nội dung một truy vấn). */
export async function listAccountDailyResultsForDay(accountId: number, dateKey: string) {
  const db = await requireDb();
  return db
    .select({ eventId: cfopDailyResults.eventId, elapsedMs: cfopDailyResults.elapsedMs, penalty: cfopDailyResults.penalty })
    .from(cfopDailyResults)
    .where(and(eq(cfopDailyResults.accountId, accountId), eq(cfopDailyResults.dateKey, dateKey)));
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

export type DailyBoardRow = {
  accountId: number;
  displayName: string;
  avatarUrl: string | null;
  elapsedMs: number;
  penalty: "none" | "+2" | "DNF";
  days: number;
};

/** Top của một ngày, đọc thẳng theo index (dateKey, eventId, effectiveMs, accountId). */
export async function topDailyResults(dateKey: string, eventId: string, limit: number, accountIds?: readonly number[]): Promise<DailyBoardRow[]> {
  if (accountIds && !accountIds.length) return [];
  const db = await requireDb();
  const rows = await db
    .select({
      accountId: cfopDailyResults.accountId,
      displayName: cfopAccounts.displayName,
      avatarUrl: effectiveAvatarUrl,
      elapsedMs: cfopDailyResults.elapsedMs,
      penalty: cfopDailyResults.penalty,
    })
    .from(cfopDailyResults)
    .innerJoin(cfopAccounts, eq(cfopDailyResults.accountId, cfopAccounts.id))
    .where(and(eq(cfopDailyResults.dateKey, dateKey), eq(cfopDailyResults.eventId, eventId), accountIds ? inArray(cfopDailyResults.accountId, [...accountIds]) : undefined))
    .orderBy(asc(cfopDailyResults.effectiveMs), asc(cfopDailyResults.accountId))
    .limit(limit);
  return rows.map(row => ({ ...row, days: 1 }));
}

export async function countDailyResults(dateKey: string, eventId: string) {
  const db = await requireDb();
  const [row] = await db
    .select({ total: count() })
    .from(cfopDailyResults)
    .where(and(eq(cfopDailyResults.dateKey, dateKey), eq(cfopDailyResults.eventId, eventId)));
  return Number(row?.total ?? 0);
}

/** Độ rộng một ô thời gian khi đếm phân bố để tính hạng. */
export const RANK_BUCKET_MS = 10;

/**
 * Phân bố số người theo ô thời gian 10 ms, đã cộng dồn: `prefix[i]` là số người có thời gian
 * thuộc các ô nhỏ hơn `buckets[i]`. Chỉ trả vài nghìn dòng nên có thể giữ trong bộ nhớ vài giây
 * rồi dùng chung cho mọi người xem, thay vì mỗi người một lần đếm cả bảng.
 */
export type RankHistogram = { buckets: number[]; prefix: number[]; total: number };

function toHistogram(rows: { bucket: number | string; total: number | string }[]): RankHistogram {
  const buckets: number[] = [];
  const prefix: number[] = [];
  let running = 0;
  for (const row of rows) {
    buckets.push(Number(row.bucket));
    prefix.push(running);
    running += Number(row.total);
  }
  return { buckets, prefix, total: running };
}

/** Số người nằm ở các ô nhỏ hơn ô `bucket` (tìm nhị phân). */
export function countBeforeBucket(histogram: RankHistogram, bucket: number) {
  let low = 0;
  let high = histogram.buckets.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (histogram.buckets[middle] < bucket) low = middle + 1;
    else high = middle;
  }
  return low < histogram.buckets.length ? histogram.prefix[low] : histogram.total;
}

export async function dailyRankHistogram(dateKey: string, eventId: string): Promise<RankHistogram> {
  const db = await requireDb();
  const bucket = sql<number>`floor(${cfopDailyResults.effectiveMs} / ${RANK_BUCKET_MS})`;
  const rows = await db
    .select({ bucket, total: count() })
    .from(cfopDailyResults)
    .where(and(eq(cfopDailyResults.dateKey, dateKey), eq(cfopDailyResults.eventId, eventId)))
    .groupBy(bucket)
    .orderBy(bucket);
  return toHistogram(rows);
}

/**
 * Hạng của tài khoản trong ngày: số người xếp trước (thời gian tốt hơn, hoặc bằng mà id nhỏ hơn) cộng 1.
 * Có `histogram` thì chỉ đếm chính xác trong ô của mình, còn các ô trước lấy từ phân bố đã lưu.
 */
export async function dailyRankOf(accountId: number, dateKey: string, eventId: string, histogram?: RankHistogram) {
  const db = await requireDb();
  const [mine] = await db
    .select({ rankMs: cfopDailyResults.effectiveMs })
    .from(cfopDailyResults)
    .where(and(eq(cfopDailyResults.accountId, accountId), eq(cfopDailyResults.dateKey, dateKey), eq(cfopDailyResults.eventId, eventId)))
    .limit(1);
  if (!mine || mine.rankMs == null) return null;
  const bucket = Math.floor(mine.rankMs / RANK_BUCKET_MS);
  const fromMs = histogram ? bucket * RANK_BUCKET_MS : 0;
  const [ahead] = await db
    .select({ total: count() })
    .from(cfopDailyResults)
    .where(and(
      eq(cfopDailyResults.dateKey, dateKey),
      eq(cfopDailyResults.eventId, eventId),
      gte(cfopDailyResults.effectiveMs, fromMs),
      or(lt(cfopDailyResults.effectiveMs, mine.rankMs), and(eq(cfopDailyResults.effectiveMs, mine.rankMs), lt(cfopDailyResults.accountId, accountId))),
    ));
  return (histogram ? countBeforeBucket(histogram, bucket) : 0) + Number(ahead?.total ?? 0) + 1;
}

/** Top của tuần từ bảng thành tích tốt nhất; lấy lại lượt giải tốt nhất để hiện đúng thời gian và penalty. */
export async function topWeeklyResults(weekStart: string, toKey: string, eventId: string, limit: number, accountIds?: readonly number[]): Promise<DailyBoardRow[]> {
  if (accountIds && !accountIds.length) return [];
  const db = await requireDb();
  const best = await db
    .select({
      accountId: cfopDailyWeekBests.accountId,
      displayName: cfopAccounts.displayName,
      avatarUrl: effectiveAvatarUrl,
      bestMs: cfopDailyWeekBests.bestMs,
      days: cfopDailyWeekBests.days,
    })
    .from(cfopDailyWeekBests)
    .innerJoin(cfopAccounts, eq(cfopDailyWeekBests.accountId, cfopAccounts.id))
    .where(and(eq(cfopDailyWeekBests.weekStart, weekStart), eq(cfopDailyWeekBests.eventId, eventId), accountIds ? inArray(cfopDailyWeekBests.accountId, [...accountIds]) : undefined))
    .orderBy(asc(cfopDailyWeekBests.bestMs), asc(cfopDailyWeekBests.accountId))
    .limit(limit);
  if (!best.length) return [];
  const attempts = await db
    .select({ accountId: cfopDailyResults.accountId, elapsedMs: cfopDailyResults.elapsedMs, penalty: cfopDailyResults.penalty, rankMs: cfopDailyResults.effectiveMs })
    .from(cfopDailyResults)
    .where(and(
      inArray(cfopDailyResults.accountId, best.map(row => row.accountId)),
      gte(cfopDailyResults.dateKey, weekStart),
      lte(cfopDailyResults.dateKey, toKey),
      eq(cfopDailyResults.eventId, eventId),
    ));
  const bestAttempt = new Map<number, (typeof attempts)[number]>();
  for (const attempt of attempts) {
    const current = bestAttempt.get(attempt.accountId);
    if (!current || (attempt.rankMs ?? DAILY_DNF_MS) < (current.rankMs ?? DAILY_DNF_MS)) bestAttempt.set(attempt.accountId, attempt);
  }
  return best.map(row => {
    const attempt = bestAttempt.get(row.accountId);
    return {
      accountId: row.accountId,
      displayName: row.displayName,
      avatarUrl: row.avatarUrl,
      elapsedMs: attempt?.elapsedMs ?? row.bestMs,
      penalty: attempt?.penalty ?? (row.bestMs === DAILY_DNF_MS ? "DNF" : "none"),
      days: row.days,
    };
  });
}

export async function countWeeklyResults(weekStart: string, eventId: string) {
  const db = await requireDb();
  const [row] = await db
    .select({ total: count() })
    .from(cfopDailyWeekBests)
    .where(and(eq(cfopDailyWeekBests.weekStart, weekStart), eq(cfopDailyWeekBests.eventId, eventId)));
  return Number(row?.total ?? 0);
}

export async function weeklyRankHistogram(weekStart: string, eventId: string): Promise<RankHistogram> {
  const db = await requireDb();
  const bucket = sql<number>`floor(${cfopDailyWeekBests.bestMs} / ${RANK_BUCKET_MS})`;
  const rows = await db
    .select({ bucket, total: count() })
    .from(cfopDailyWeekBests)
    .where(and(eq(cfopDailyWeekBests.weekStart, weekStart), eq(cfopDailyWeekBests.eventId, eventId)))
    .groupBy(bucket)
    .orderBy(bucket);
  return toHistogram(rows);
}

export async function weeklyRankOf(accountId: number, weekStart: string, eventId: string, histogram?: RankHistogram) {
  const db = await requireDb();
  const [mine] = await db
    .select({ bestMs: cfopDailyWeekBests.bestMs })
    .from(cfopDailyWeekBests)
    .where(and(eq(cfopDailyWeekBests.accountId, accountId), eq(cfopDailyWeekBests.weekStart, weekStart), eq(cfopDailyWeekBests.eventId, eventId)))
    .limit(1);
  if (!mine) return null;
  const bucket = Math.floor(mine.bestMs / RANK_BUCKET_MS);
  const fromMs = histogram ? bucket * RANK_BUCKET_MS : 0;
  const [ahead] = await db
    .select({ total: count() })
    .from(cfopDailyWeekBests)
    .where(and(
      eq(cfopDailyWeekBests.weekStart, weekStart),
      eq(cfopDailyWeekBests.eventId, eventId),
      gte(cfopDailyWeekBests.bestMs, fromMs),
      or(lt(cfopDailyWeekBests.bestMs, mine.bestMs), and(eq(cfopDailyWeekBests.bestMs, mine.bestMs), lt(cfopDailyWeekBests.accountId, accountId))),
    ));
  return (histogram ? countBeforeBucket(histogram, bucket) : 0) + Number(ahead?.total ?? 0) + 1;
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
