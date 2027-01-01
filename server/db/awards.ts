import { isNotNull, and, asc, count, desc, eq, gte, inArray, isNull, lt, lte, ne, or, sql } from "drizzle-orm";
import {
  cfopAccountIdentities,
  cfopAccounts,
  cfopAwardNominees,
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

/** Người có single nhanh nhất từng nội dung trong khoảng ngày (bằng nhau thì mỗi người một dòng). */
export async function fastestDailySingles(from: string, to: string) {
  const db = await requireDb();
  const best = db
    .select({
      accountId: cfopDailyResults.accountId,
      eventId: cfopDailyResults.eventId,
      bestMs: sql<number>`min(${cfopDailyResults.effectiveMs})`.as("bestMs"),
      place: sql<number>`rank() over (partition by ${cfopDailyResults.eventId} order by min(${cfopDailyResults.effectiveMs}))`.as("place"),
    })
    .from(cfopDailyResults)
    .innerJoin(cfopAccounts, eq(cfopAccounts.id, cfopDailyResults.accountId))
    .where(and(cleanDaily(from, to), eligible))
    .groupBy(cfopDailyResults.accountId, cfopDailyResults.eventId)
    .as("best");
  const rows = await db
    .select({ accountId: best.accountId, eventId: best.eventId, value: best.bestMs })
    .from(best)
    .where(eq(best.place, 1))
    .orderBy(asc(best.accountId));
  return rows.map(row => ({ accountId: row.accountId, eventId: row.eventId, value: Number(row.value) }));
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

/**
 * Trung bình `window` lượt 3x3 Thử thách ngày đầu tiên và `window` lượt cuối cùng trong khoảng ngày,
 * chỉ lấy người đủ lượt cho hai đoạn không chồng nhau.
 */
export async function dailyFirstAndLastMeans(from: string, to: string, window: number) {
  const db = await requireDb();
  const numbered = db
    .select({
      accountId: cfopDailyResults.accountId,
      solveMs: sql<number>`${cfopDailyResults.effectiveMs}`.as("solveMs"),
      head: sql<number>`row_number() over (partition by ${cfopDailyResults.accountId} order by ${cfopDailyResults.dateKey})`.as("head"),
      tail: sql<number>`row_number() over (partition by ${cfopDailyResults.accountId} order by ${cfopDailyResults.dateKey} desc)`.as("tail"),
    })
    .from(cfopDailyResults)
    .innerJoin(cfopAccounts, eq(cfopAccounts.id, cfopDailyResults.accountId))
    .where(and(cleanDaily(from, to, "333"), eligible))
    .as("numbered");
  const rows = await db
    .select({
      accountId: numbered.accountId,
      first: sql<string>`avg(case when ${numbered.head} <= ${window} then ${numbered.solveMs} end)`,
      last: sql<string>`avg(case when ${numbered.tail} <= ${window} then ${numbered.solveMs} end)`,
    })
    .from(numbered)
    .groupBy(numbered.accountId)
    .having(sql`count(*) >= ${window * 2}`);
  return rows.map(row => ({ accountId: row.accountId, first: Number(row.first), last: Number(row.last) }));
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
      accountId: sql<number>`${cfopCompetitionResults.accountId}`.mapWith(Number).as("accountId"),
      solveMs: sql<number>`${time}`.as("solveMs"),
      place: sql<number>`rank() over (partition by ${cfopCompetitionResults.roundId} order by ${time})`.as("place"),
      players: sql<number>`count(*) over (partition by ${cfopCompetitionResults.roundId})`.as("players"),
    })
    .from(cfopCompetitionResults)
    .innerJoin(cfopCompetitionRounds, eq(cfopCompetitionRounds.id, cfopCompetitionResults.roundId))
    .innerJoin(cfopCompetitionRooms, eq(cfopCompetitionRooms.id, cfopCompetitionRounds.roomId))
    .where(and(
      // Khách không có tài khoản: không tính vào ván thắng, cũng không tính là người chơi cùng ván.
      isNotNull(cfopCompetitionResults.accountId),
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
    .select({
      createdAt: cfopAccounts.createdAt,
      lockedAt: cfopAccounts.lockedAt,
      activityVisibility: cfopAccounts.activityVisibility,
      wcaVerifiedAt: cfopAccounts.wcaVerifiedAt,
    })
    .from(cfopAccounts)
    .where(eq(cfopAccounts.id, accountId))
    .limit(1);
  return row ?? null;
}

/** Tài khoản đã liên kết đăng nhập Google hoặc Facebook chưa. */
export async function hasLinkedSignIn(accountId: number) {
  const db = await requireDb();
  const rows = await db.select({ id: cfopAccountIdentities.id }).from(cfopAccountIdentities).where(eq(cfopAccountIdentities.accountId, accountId)).limit(1);
  return rows.length > 0;
}

/** Số ngày một người có chơi Thử thách ngày, tính từ trước tới nay. */
export async function accountDailyDays(accountId: number) {
  const db = await requireDb();
  const [row] = await db
    .select({ value: sql<number>`count(distinct ${cfopDailyResults.dateKey})` })
    .from(cfopDailyResults)
    .where(eq(cfopDailyResults.accountId, accountId));
  return Number(row?.value ?? 0);
}

/** Mọi phiếu một người đã bầu, kèm tên đề cử, để biết năm nào có đi bầu và có bầu trúng không. */
export async function accountVoteHistory(accountId: number) {
  const db = await requireDb();
  return db
    .select({ year: cfopAwardVotes.year, category: cfopAwardVotes.category, name: cfopAwardNominees.name })
    .from(cfopAwardVotes)
    .innerJoin(cfopAwardNominees, eq(cfopAwardNominees.id, cfopAwardVotes.nomineeId))
    .where(eq(cfopAwardVotes.voterId, accountId));
}

export async function listAwardNominees(year: number) {
  const db = await requireDb();
  return db
    .select({ id: cfopAwardNominees.id, category: cfopAwardNominees.category, name: cfopAwardNominees.name, note: cfopAwardNominees.note, url: cfopAwardNominees.url })
    .from(cfopAwardNominees)
    .where(eq(cfopAwardNominees.year, year))
    .orderBy(asc(cfopAwardNominees.name), asc(cfopAwardNominees.id));
}

export async function findAwardNominee(id: number) {
  const db = await requireDb();
  const [row] = await db.select().from(cfopAwardNominees).where(eq(cfopAwardNominees.id, id)).limit(1);
  return row ?? null;
}

export async function insertAwardNominee(nominee: { year: number; category: VoteAward; name: string; note: string; url: string }) {
  const db = await requireDb();
  await db.insert(cfopAwardNominees).values(nominee);
}

/** Xoá đề cử kéo theo phiếu đã bầu cho đề cử đó (khoá ngoại). */
export async function deleteAwardNominee(id: number) {
  const db = await requireDb();
  await db.delete(cfopAwardNominees).where(eq(cfopAwardNominees.id, id));
}

export async function saveAwardVote(vote: { year: number; category: VoteAward; voterId: number; nomineeId: number }) {
  const db = await requireDb();
  await db.insert(cfopAwardVotes).values(vote).onDuplicateKeyUpdate({ set: { nomineeId: vote.nomineeId, createdAt: sql`now()` } });
}

export async function deleteAwardVote(year: number, category: VoteAward, voterId: number) {
  const db = await requireDb();
  await db.delete(cfopAwardVotes).where(and(eq(cfopAwardVotes.year, year), eq(cfopAwardVotes.category, category), eq(cfopAwardVotes.voterId, voterId)));
}

export async function accountAwardVotes(year: number, voterId: number) {
  const db = await requireDb();
  return db
    .select({ category: cfopAwardVotes.category, nomineeId: cfopAwardVotes.nomineeId })
    .from(cfopAwardVotes)
    .where(and(eq(cfopAwardVotes.year, year), eq(cfopAwardVotes.voterId, voterId)));
}

/** Số phiếu của từng đề cử, nhiều phiếu trước. Phiếu của tài khoản bị khoá không tính. */
export async function awardVoteTally(year: number) {
  const db = await requireDb();
  const rows = await db
    .select({ category: cfopAwardVotes.category, name: cfopAwardNominees.name, value: count() })
    .from(cfopAwardVotes)
    .innerJoin(cfopAccounts, eq(cfopAccounts.id, cfopAwardVotes.voterId))
    .innerJoin(cfopAwardNominees, eq(cfopAwardNominees.id, cfopAwardVotes.nomineeId))
    .where(and(eq(cfopAwardVotes.year, year), isNull(cfopAccounts.lockedAt)))
    .groupBy(cfopAwardVotes.category, cfopAwardVotes.nomineeId, cfopAwardNominees.name)
    .orderBy(desc(count()), asc(cfopAwardVotes.nomineeId));
  return rows.map(row => ({ category: row.category, name: row.name, value: Number(row.value) }));
}

export async function closedAwardSeasons() {
  const db = await requireDb();
  const rows = await db.select({ year: cfopAwardSeasons.year }).from(cfopAwardSeasons);
  return new Set(rows.map(row => row.year));
}

export type AwardWinnerInput = { category: AwardCategory; accountId?: number | null; name?: string | null; value: number; postId?: number | null };

/**
 * Ghi kết quả một năm. Tiến trình khác đã chốt trước (trùng khoá năm) thì giữ nguyên bản đó.
 * Trả về true khi chính lần này ghi được, để chỉ báo người thắng một lần.
 */
export async function saveAwardSeason(year: number, winners: readonly AwardWinnerInput[]) {
  const db = await requireDb();
  try {
    await db.transaction(async tx => {
      await tx.insert(cfopAwardSeasons).values({ year });
      if (winners.length)
        await tx.insert(cfopAwardWinners).values(
          winners.map(winner => ({ year, category: winner.category, accountId: winner.accountId ?? null, name: winner.name ?? null, value: winner.value, postId: winner.postId ?? null }))
        );
    });
    return true;
  } catch (error) {
    const code = (error as { code?: string }).code;
    const cause = (error as { cause?: { code?: string } }).cause;
    if (code !== "ER_DUP_ENTRY" && cause?.code !== "ER_DUP_ENTRY") throw error;
    return false;
  }
}

/** Kết quả từ năm `fromYear`, năm mới trước. Người bị khoá hay đã ẩn hoạt động thì không hiện. */
export async function listAwardWinners(fromYear: number) {
  const db = await requireDb();
  return db
    .select({
      id: cfopAwardWinners.id,
      year: cfopAwardWinners.year,
      category: cfopAwardWinners.category,
      accountId: cfopAwardWinners.accountId,
      name: cfopAwardWinners.name,
      value: cfopAwardWinners.value,
      postId: cfopAwardWinners.postId,
      displayName: cfopAccounts.displayName,
      avatarUrl: effectiveAvatarUrl,
    })
    .from(cfopAwardWinners)
    .leftJoin(cfopAccounts, eq(cfopAccounts.id, cfopAwardWinners.accountId))
    .where(and(gte(cfopAwardWinners.year, fromYear), or(isNull(cfopAwardWinners.accountId), eligible)))
    .orderBy(desc(cfopAwardWinners.year), asc(cfopAwardWinners.id));
}

export async function accountAwards(accountId: number) {
  const db = await requireDb();
  return db
    .select({ year: cfopAwardWinners.year, category: cfopAwardWinners.category })
    .from(cfopAwardWinners)
    .innerJoin(cfopAccounts, eq(cfopAccounts.id, cfopAwardWinners.accountId))
    .where(and(eq(cfopAwardWinners.accountId, accountId), eligible))
    .orderBy(desc(cfopAwardWinners.year), asc(cfopAwardWinners.id));
}
