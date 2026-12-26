import { and, asc, count, desc, eq, inArray, isNotNull, isNull, lte, ne, sql } from "drizzle-orm";
import { cfopAccounts, cfopPodiumContests, cfopPodiumPicks, cfopPodiumResults } from "../../drizzle/schema";
import type { PodiumPerson, PodiumPlace } from "../../shared/podium";
import { effectiveAvatarUrl } from "./accountSelectors";
import { requireDb } from "./core";

/** Được lên bảng xếp hạng: không bị khoá và không ẩn hoạt động với mọi người. */
const eligible = and(isNull(cfopAccounts.lockedAt), ne(cfopAccounts.activityVisibility, "nobody"));

export type PodiumContestInput = { competitionId: string; name: string; startDate: string; endDate: string; lockAt: number };

export async function findPodiumContest(competitionId: string) {
  const db = await requireDb();
  const [row] = await db.select().from(cfopPodiumContests).where(eq(cfopPodiumContests.competitionId, competitionId)).limit(1);
  return row ?? null;
}

/** Tạo giải khi có dự đoán đầu tiên; đã có thì cập nhật tên, ngày và giờ khoá theo lịch mới nhất. */
export async function savePodiumContest(input: PodiumContestInput) {
  const db = await requireDb();
  await db
    .insert(cfopPodiumContests)
    .values(input)
    .onDuplicateKeyUpdate({ set: { name: input.name, startDate: input.startDate, endDate: input.endDate, lockAt: input.lockAt } });
  const saved = await findPodiumContest(input.competitionId);
  if (!saved) throw new Error("Podium contest was not saved");
  return saved;
}

export async function savePodiumPick(pick: { contestId: number; eventId: string; accountId: number; picks: PodiumPerson[] }) {
  const db = await requireDb();
  const picks = JSON.stringify(pick.picks);
  await db
    .insert(cfopPodiumPicks)
    .values({ contestId: pick.contestId, eventId: pick.eventId, accountId: pick.accountId, picks })
    .onDuplicateKeyUpdate({ set: { picks } });
}

export async function accountPodiumPicks(contestId: number, accountId: number) {
  const db = await requireDb();
  const rows = await db
    .select({ eventId: cfopPodiumPicks.eventId, picks: cfopPodiumPicks.picks, points: cfopPodiumPicks.points })
    .from(cfopPodiumPicks)
    .where(and(eq(cfopPodiumPicks.contestId, contestId), eq(cfopPodiumPicks.accountId, accountId)));
  return rows.map(row => ({ eventId: row.eventId, points: row.points, picks: JSON.parse(row.picks) as PodiumPerson[] }));
}

/** Số người đã đoán từng nội dung của một giải. */
export async function podiumPickCounts(contestId: number) {
  const db = await requireDb();
  const rows = await db
    .select({ eventId: cfopPodiumPicks.eventId, value: count() })
    .from(cfopPodiumPicks)
    .where(eq(cfopPodiumPicks.contestId, contestId))
    .groupBy(cfopPodiumPicks.eventId);
  return Object.fromEntries(rows.map(row => [row.eventId, Number(row.value)]));
}

export async function podiumResults(contestIds: readonly number[]) {
  if (!contestIds.length) return [];
  const db = await requireDb();
  const rows = await db.select().from(cfopPodiumResults).where(inArray(cfopPodiumResults.contestId, [...contestIds]));
  return rows.map(row => ({ contestId: row.contestId, eventId: row.eventId, podium: JSON.parse(row.podium) as PodiumPlace[] }));
}

/** Giải đã khoá dự đoán mà chưa chấm xong. */
export async function openPodiumContests(now: number) {
  const db = await requireDb();
  return db
    .select()
    .from(cfopPodiumContests)
    .where(and(isNull(cfopPodiumContests.settledAt), lte(cfopPodiumContests.lockAt, now)))
    .orderBy(asc(cfopPodiumContests.lockAt))
    .limit(5);
}

/** Giải gần đây đã khoá, để xem lại kết quả. */
export async function recentPodiumContests(now: number, limit = 12) {
  const db = await requireDb();
  return db.select().from(cfopPodiumContests).where(lte(cfopPodiumContests.lockAt, now)).orderBy(desc(cfopPodiumContests.lockAt)).limit(limit);
}

export async function unscoredPodiumPicks(contestId: number, eventId: string) {
  const db = await requireDb();
  const rows = await db
    .select({ accountId: cfopPodiumPicks.accountId, picks: cfopPodiumPicks.picks })
    .from(cfopPodiumPicks)
    .where(and(eq(cfopPodiumPicks.contestId, contestId), eq(cfopPodiumPicks.eventId, eventId), isNull(cfopPodiumPicks.points)));
  return rows.map(row => ({ accountId: row.accountId, picks: JSON.parse(row.picks) as PodiumPerson[] }));
}

/** Nội dung có người đoán mà chưa có podium thật. */
export async function pendingPodiumEvents(contestId: number) {
  const db = await requireDb();
  const [picked, done] = await Promise.all([
    db.selectDistinct({ eventId: cfopPodiumPicks.eventId }).from(cfopPodiumPicks).where(eq(cfopPodiumPicks.contestId, contestId)),
    db.select({ eventId: cfopPodiumResults.eventId }).from(cfopPodiumResults).where(eq(cfopPodiumResults.contestId, contestId)),
  ]);
  const scored = new Set(done.map(row => row.eventId));
  return picked.map(row => row.eventId).filter(eventId => !scored.has(eventId));
}

/** Ghi podium và điểm của một nội dung trong một giao dịch, để không có điểm nửa chừng. */
export async function savePodiumScores(
  contestId: number,
  eventId: string,
  podium: PodiumPlace[],
  scores: readonly { accountId: number; points: number; perfect: boolean }[],
  now: number
) {
  const db = await requireDb();
  await db.transaction(async tx => {
    await tx
      .insert(cfopPodiumResults)
      .values({ contestId, eventId, podium: JSON.stringify(podium), scoredAt: now })
      .onDuplicateKeyUpdate({ set: { podium: JSON.stringify(podium), scoredAt: now } });
    for (const score of scores)
      await tx
        .update(cfopPodiumPicks)
        .set({ points: score.points, perfect: score.perfect })
        .where(and(eq(cfopPodiumPicks.contestId, contestId), eq(cfopPodiumPicks.eventId, eventId), eq(cfopPodiumPicks.accountId, score.accountId)));
  });
}

/** Đánh dấu đã chấm xong. Trả về true khi chính lần này đánh dấu được, để chỉ báo điểm một lần. */
export async function settlePodiumContest(contestId: number, now: number) {
  const db = await requireDb();
  const [result] = await db
    .update(cfopPodiumContests)
    .set({ settledAt: now })
    .where(and(eq(cfopPodiumContests.id, contestId), isNull(cfopPodiumContests.settledAt)));
  return result.affectedRows > 0;
}

/** Tổng điểm mỗi người ở một giải, để báo cho họ. */
export async function podiumContestTotals(contestId: number) {
  const db = await requireDb();
  const rows = await db
    .select({ accountId: cfopPodiumPicks.accountId, points: sql<number>`sum(${cfopPodiumPicks.points})` })
    .from(cfopPodiumPicks)
    .where(and(eq(cfopPodiumPicks.contestId, contestId), isNotNull(cfopPodiumPicks.points)))
    .groupBy(cfopPodiumPicks.accountId);
  return rows.map(row => ({ accountId: row.accountId, points: Number(row.points) }));
}

/** Bảng xếp hạng: tổng điểm, rồi số lần trúng trọn podium. Bỏ `contestId` là tính mọi giải. */
export async function podiumLeaderboard(contestId: number | null, limit: number) {
  const db = await requireDb();
  const points = sql<number>`sum(${cfopPodiumPicks.points})`;
  const perfect = sql<number>`sum(${cfopPodiumPicks.perfect})`;
  const rows = await db
    .select({ accountId: cfopPodiumPicks.accountId, displayName: cfopAccounts.displayName, avatarUrl: effectiveAvatarUrl, points, perfect })
    .from(cfopPodiumPicks)
    .innerJoin(cfopAccounts, eq(cfopAccounts.id, cfopPodiumPicks.accountId))
    .where(and(contestId === null ? undefined : eq(cfopPodiumPicks.contestId, contestId), isNotNull(cfopPodiumPicks.points), eligible))
    .groupBy(cfopPodiumPicks.accountId, cfopAccounts.displayName, cfopAccounts.avatarUrl, cfopAccounts.customAvatarAt, cfopAccounts.id)
    .orderBy(desc(points), desc(perfect), asc(cfopPodiumPicks.accountId))
    .limit(limit);
  return rows.map(row => ({ ...row, points: Number(row.points), perfect: Number(row.perfect) }));
}

/** Tổng điểm và số lần trúng trọn của một người, cho danh hiệu trên trang cá nhân. */
export async function accountPodiumTotals(accountId: number) {
  const db = await requireDb();
  const [row] = await db
    .select({ points: sql<number>`coalesce(sum(${cfopPodiumPicks.points}), 0)`, perfect: sql<number>`coalesce(sum(${cfopPodiumPicks.perfect}), 0)` })
    .from(cfopPodiumPicks)
    .innerJoin(cfopAccounts, eq(cfopAccounts.id, cfopPodiumPicks.accountId))
    .where(and(eq(cfopPodiumPicks.accountId, accountId), eligible));
  return { points: Number(row?.points ?? 0), perfect: Number(row?.perfect ?? 0) };
}
