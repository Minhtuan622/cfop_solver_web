import { and, asc, count, desc, eq, gte, inArray, isNull, lt, lte, ne, sql } from "drizzle-orm";
import {
  cfopAccounts,
  cfopAwardSeasons,
  cfopAwardVotes,
  cfopAwardWinners,
  cfopCompetitionResults,
  cfopCompetitionRooms,
  cfopCompetitionRounds,
  cfopDailyResults,
  cfopFeedPosts,
} from "../../drizzle/schema";
import type { AwardCategory, VoteAward } from "../../shared/awards";
import { requireDb } from "./core";
import { effectiveAvatarUrl } from "./accountSelectors";

/** Số dòng đầu bảng lấy ra: đủ để thấy các trường hợp bằng điểm mà không đọc cả bảng. */
const TOP_ROWS = 10;

export type AwardScore = { accountId: number; value: number; postId?: number | null };

/** Được nêu tên trong giải: không bị khoá và không ẩn hoạt động với mọi người. */
const eligible = and(isNull(cfopAccounts.lockedAt), ne(cfopAccounts.activityVisibility, "nobody"));

const toScores = (rows: { accountId: number; value: unknown }[]): AwardScore[] =>
  rows.map(row => ({ accountId: row.accountId, value: Number(row.value) }));

/** Lượt Thử thách ngày được tính giải: trong tháng, không DNF, không bị đánh dấu nghi ngờ. */
function cleanDaily(from: string, to: string, eventId?: string) {
  return and(
    gte(cfopDailyResults.dateKey, from),
    lte(cfopDailyResults.dateKey, to),
    eventId ? eq(cfopDailyResults.eventId, eventId) : undefined,
    ne(cfopDailyResults.penalty, "DNF"),
    eq(cfopDailyResults.flags, ""),
  );
}

/** Single nhanh nhất của mỗi người, nhanh trước. */
export async function fastestDailySingles(from: string, to: string, eventId: string) {
  const db = await requireDb();
  const best = sql<number>`min(${cfopDailyResults.effectiveMs})`;
  const rows = await db
    .select({ accountId: cfopDailyResults.accountId, value: best })
    .from(cfopDailyResults)
    .innerJoin(cfopAccounts, eq(cfopAccounts.id, cfopDailyResults.accountId))
    .where(and(cleanDaily(from, to, eventId), eligible))
    .groupBy(cfopDailyResults.accountId)
    .orderBy(asc(best), asc(cfopDailyResults.accountId))
    .limit(TOP_ROWS);
  return toScores(rows);
}

/** Số ngày có chơi Thử thách ngày (nội dung nào cũng được, DNF vẫn tính là có chơi). */
export async function dailyDaysPlayed(from: string, to: string) {
  const db = await requireDb();
  const days = sql<number>`count(distinct ${cfopDailyResults.dateKey})`;
  const rows = await db
    .select({ accountId: cfopDailyResults.accountId, value: days })
    .from(cfopDailyResults)
    .innerJoin(cfopAccounts, eq(cfopAccounts.id, cfopDailyResults.accountId))
    .where(and(gte(cfopDailyResults.dateKey, from), lte(cfopDailyResults.dateKey, to), eligible))
    .groupBy(cfopDailyResults.accountId)
    .orderBy(desc(days), asc(cfopDailyResults.accountId))
    .limit(TOP_ROWS);
  return toScores(rows);
}

/** Trung bình thời gian 3x3 Thử thách ngày của những người có đủ số lượt. */
export async function dailyMeans(from: string, to: string, minSolves: number) {
  const db = await requireDb();
  const rows = await db
    .select({ accountId: cfopDailyResults.accountId, value: sql<string>`avg(${cfopDailyResults.effectiveMs})` })
    .from(cfopDailyResults)
    .innerJoin(cfopAccounts, eq(cfopAccounts.id, cfopDailyResults.accountId))
    .where(and(cleanDaily(from, to, "333"), eligible))
    .groupBy(cfopDailyResults.accountId)
    .having(sql`count(*) >= ${minSolves}`);
  return toScores(rows);
}

/**
 * Số ván thắng ở phòng thi đấu. Chỉ tính ván có từ hai người nộp; FMC và MBLD không xếp theo thời gian nên bỏ qua.
 */
export async function roomWinCounts(start: Date, end: Date) {
  const db = await requireDb();
  const time = sql`case when ${cfopCompetitionResults.penalty} = 'DNF' or ${cfopCompetitionResults.flags} <> '' then 2147483647
    when ${cfopCompetitionResults.penalty} = '+2' then ${cfopCompetitionResults.elapsedMs} + 2000
    else ${cfopCompetitionResults.elapsedMs} end`;
  const ranked = db
    .select({
      accountId: cfopCompetitionResults.accountId,
      solveMs: sql<number>`${time}`.as("solveMs"),
      place: sql<number>`rank() over (partition by ${cfopCompetitionResults.roundId} order by ${time})`.as("place"),
      players: sql<number>`count(*) over (partition by ${cfopCompetitionResults.roundId})`.as("players"),
    })
    .from(cfopCompetitionResults)
    .innerJoin(cfopCompetitionRounds, eq(cfopCompetitionRounds.id, cfopCompetitionResults.roundId))
    .innerJoin(cfopCompetitionRooms, eq(cfopCompetitionRooms.id, cfopCompetitionRounds.roomId))
    .where(and(
      gte(cfopCompetitionResults.submittedAt, start),
      lt(cfopCompetitionResults.submittedAt, end),
      sql`${cfopCompetitionRooms.eventId} not in ('333fm', '333mbf')`,
    ))
    .as("ranked");
  const rows = await db
    .select({ accountId: ranked.accountId, value: count() })
    .from(ranked)
    .innerJoin(cfopAccounts, eq(cfopAccounts.id, ranked.accountId))
    .where(and(eq(ranked.place, 1), sql`${ranked.players} >= 2`, sql`${ranked.solveMs} < 2147483647`, eligible))
    .groupBy(ranked.accountId)
    .orderBy(desc(count()), asc(ranked.accountId))
    .limit(TOP_ROWS);
  return toScores(rows);
}

/** Bài công khai nhiều cảm xúc nhất viết trong khoảng thời gian. */
export async function mostReactedPosts(start: Date, end: Date) {
  const db = await requireDb();
  const total = sql<number>`${cfopFeedPosts.likeCount} + ${cfopFeedPosts.hahaCount} + ${cfopFeedPosts.wowCount}`;
  const rows = await db
    .select({ accountId: cfopFeedPosts.accountId, value: total, postId: cfopFeedPosts.id })
    .from(cfopFeedPosts)
    .innerJoin(cfopAccounts, eq(cfopAccounts.id, cfopFeedPosts.accountId))
    .where(and(
      gte(cfopFeedPosts.createdAt, start),
      lt(cfopFeedPosts.createdAt, end),
      isNull(cfopFeedPosts.groupId),
      isNull(cfopFeedPosts.hiddenAt),
      ne(cfopFeedPosts.kind, "share"),
      isNull(cfopAccounts.lockedAt),
      eq(cfopAccounts.isPrivate, false),
      eq(cfopAccounts.activityVisibility, "everyone"),
    ))
    .orderBy(desc(total), asc(cfopFeedPosts.id))
    .limit(TOP_ROWS);
  return rows.map(row => ({ accountId: row.accountId, value: Number(row.value), postId: row.postId }));
}

/** Tên và ảnh của những người được nêu trong giải; người bị khoá hay đã ẩn hoạt động thì không có mặt. */
export async function awardPeople(accountIds: readonly number[]) {
  if (!accountIds.length) return new Map<number, { displayName: string; avatarUrl: string | null }>();
  const db = await requireDb();
  const rows = await db
    .select({ id: cfopAccounts.id, displayName: cfopAccounts.displayName, avatarUrl: effectiveAvatarUrl })
    .from(cfopAccounts)
    .where(and(inArray(cfopAccounts.id, [...new Set(accountIds)]), eligible));
  return new Map(rows.map(row => [row.id, { displayName: row.displayName, avatarUrl: row.avatarUrl }]));
}

export async function awardAccount(accountId: number) {
  const db = await requireDb();
  const [row] = await db
    .select({ createdAt: cfopAccounts.createdAt, lockedAt: cfopAccounts.lockedAt, activityVisibility: cfopAccounts.activityVisibility })
    .from(cfopAccounts)
    .where(eq(cfopAccounts.id, accountId))
    .limit(1);
  return row ?? null;
}

export async function saveAwardVote(vote: { month: string; category: VoteAward; voterId: number; nomineeId: number }) {
  const db = await requireDb();
  await db.insert(cfopAwardVotes).values(vote).onDuplicateKeyUpdate({ set: { nomineeId: vote.nomineeId, createdAt: sql`now()` } });
}

export async function deleteAwardVote(month: string, category: VoteAward, voterId: number) {
  const db = await requireDb();
  await db.delete(cfopAwardVotes).where(and(eq(cfopAwardVotes.month, month), eq(cfopAwardVotes.category, category), eq(cfopAwardVotes.voterId, voterId)));
}

export async function accountAwardVotes(month: string, voterId: number) {
  const db = await requireDb();
  return db
    .select({ category: cfopAwardVotes.category, nomineeId: cfopAwardVotes.nomineeId })
    .from(cfopAwardVotes)
    .where(and(eq(cfopAwardVotes.month, month), eq(cfopAwardVotes.voterId, voterId)));
}

/** Số phiếu của từng người theo hạng mục, nhiều phiếu trước. Phiếu của tài khoản bị khoá không tính. */
export async function awardVoteTally(month: string) {
  const db = await requireDb();
  const rows = await db
    .select({ category: cfopAwardVotes.category, accountId: cfopAwardVotes.nomineeId, value: count() })
    .from(cfopAwardVotes)
    .innerJoin(cfopAccounts, eq(cfopAccounts.id, cfopAwardVotes.voterId))
    .where(and(eq(cfopAwardVotes.month, month), isNull(cfopAccounts.lockedAt)))
    .groupBy(cfopAwardVotes.category, cfopAwardVotes.nomineeId)
    .orderBy(desc(count()), asc(cfopAwardVotes.nomineeId));
  return rows.map(row => ({ category: row.category, accountId: row.accountId, value: Number(row.value) }));
}

export async function closedAwardSeasons() {
  const db = await requireDb();
  const rows = await db.select({ month: cfopAwardSeasons.month }).from(cfopAwardSeasons);
  return new Set(rows.map(row => row.month));
}

export type AwardWinnerInput = { category: AwardCategory; accountId: number; value: number; postId?: number | null };

/** Ghi kết quả một tháng. Tiến trình khác đã chốt trước (trùng khoá tháng) thì giữ nguyên bản đó. */
export async function saveAwardSeason(month: string, winners: readonly AwardWinnerInput[]) {
  const db = await requireDb();
  try {
    await db.transaction(async tx => {
      await tx.insert(cfopAwardSeasons).values({ month });
      if (winners.length) await tx.insert(cfopAwardWinners).values(winners.map(winner => ({ month, ...winner, postId: winner.postId ?? null })));
    });
  } catch (error) {
    const code = (error as { code?: string }).code;
    const cause = (error as { cause?: { code?: string } }).cause;
    if (code !== "ER_DUP_ENTRY" && cause?.code !== "ER_DUP_ENTRY") throw error;
  }
}

/** Người thắng của các tháng gần nhất, tháng mới trước. */
export async function listAwardWinners(fromMonth: string) {
  const db = await requireDb();
  return db
    .select({
      month: cfopAwardWinners.month,
      category: cfopAwardWinners.category,
      accountId: cfopAwardWinners.accountId,
      value: cfopAwardWinners.value,
      postId: cfopAwardWinners.postId,
      displayName: cfopAccounts.displayName,
      avatarUrl: effectiveAvatarUrl,
    })
    .from(cfopAwardWinners)
    .innerJoin(cfopAccounts, eq(cfopAccounts.id, cfopAwardWinners.accountId))
    .where(and(gte(cfopAwardWinners.month, fromMonth), eligible))
    .orderBy(desc(cfopAwardWinners.month), asc(cfopAwardWinners.id));
}

export async function accountAwards(accountId: number) {
  const db = await requireDb();
  return db
    .select({ month: cfopAwardWinners.month, category: cfopAwardWinners.category })
    .from(cfopAwardWinners)
    .innerJoin(cfopAccounts, eq(cfopAccounts.id, cfopAwardWinners.accountId))
    .where(and(eq(cfopAwardWinners.accountId, accountId), eligible))
    .orderBy(desc(cfopAwardWinners.month), asc(cfopAwardWinners.id));
}
