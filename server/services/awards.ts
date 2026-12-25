import {
  MIN_DILIGENT_DAYS,
  MIN_IMPROVED_SOLVES,
  MIN_POST_REACTIONS,
  MIN_ROOM_WINS,
  MIN_VOTES,
  VOTE_AWARDS,
  finishedAwardMonths,
  monthDateRange,
  monthEndsAt,
  monthStartsAt,
  previousMonth,
  type DataAward,
} from "../../shared/awards";
import {
  awardVoteTally,
  closedAwardSeasons,
  dailyDaysPlayed,
  dailyMeans,
  fastestDailySingles,
  mostReactedPosts,
  roomWinCounts,
  saveAwardSeason,
  type AwardScore,
  type AwardWinnerInput,
} from "../db";

/** Chỉ giữ những người bằng điểm đầu bảng, và điểm đó phải đạt mức tối thiểu. `rows` đã xếp tốt trước. */
export function topScorers(rows: readonly AwardScore[], minimum = 0): AwardScore[] {
  const best = rows[0];
  if (!best || best.value < minimum) return [];
  return rows.filter(row => row.value === best.value);
}

/** Mức tiến bộ so với tháng trước, tính bằng phần vạn thời gian trung bình giảm được; chỉ lấy người nhanh hơn. */
export function improvements(current: readonly AwardScore[], before: readonly AwardScore[]): AwardScore[] {
  const previous = new Map(before.map(row => [row.accountId, row.value]));
  return current
    .flatMap(row => {
      const old = previous.get(row.accountId);
      if (!old) return [];
      const value = Math.round(((old - row.value) / old) * 10_000);
      return value > 0 ? [{ accountId: row.accountId, value }] : [];
    })
    .sort((left, right) => right.value - left.value || left.accountId - right.accountId);
}

/** Người đang đứng đầu (hoặc đã thắng) từng giải web tự trao của một tháng. */
export async function dataAwardLeaders(month: string): Promise<Record<DataAward, AwardScore[]>> {
  const { from, to } = monthDateRange(month);
  const before = monthDateRange(previousMonth(month));
  const start = new Date(monthStartsAt(month));
  const end = new Date(monthEndsAt(month));
  const [fastest333, fastest333oh, days, means, oldMeans, wins, posts] = await Promise.all([
    fastestDailySingles(from, to, "333"),
    fastestDailySingles(from, to, "333oh"),
    dailyDaysPlayed(from, to),
    dailyMeans(from, to, MIN_IMPROVED_SOLVES),
    dailyMeans(before.from, before.to, MIN_IMPROVED_SOLVES),
    roomWinCounts(start, end),
    mostReactedPosts(start, end),
  ]);
  return {
    fastest333: topScorers(fastest333),
    fastest333oh: topScorers(fastest333oh),
    diligent: topScorers(days, MIN_DILIGENT_DAYS),
    improved: topScorers(improvements(means, oldMeans)),
    roomWins: topScorers(wins, MIN_ROOM_WINS),
    // Một giải một bài: bằng cảm xúc thì bài đăng trước nhận.
    topPost: topScorers(posts, MIN_POST_REACTIONS).slice(0, 1),
  };
}

async function monthWinners(month: string): Promise<AwardWinnerInput[]> {
  const [data, tally] = await Promise.all([dataAwardLeaders(month), awardVoteTally(month)]);
  const winners: AwardWinnerInput[] = Object.entries(data).flatMap(([category, rows]) =>
    rows.map(row => ({ category: category as DataAward, accountId: row.accountId, value: row.value, postId: row.postId ?? null }))
  );
  for (const category of VOTE_AWARDS) {
    const rows = tally.filter(row => row.category === category);
    winners.push(...topScorers(rows, MIN_VOTES).map(row => ({ category, accountId: row.accountId, value: row.value })));
  }
  return winners;
}

let closing: Promise<void> | null = null;
const closed = new Set<string>();

/**
 * Chốt giải những tháng đã qua mà chưa chốt. Không cần tác vụ định kỳ: lần đầu có người mở trang giải
 * (hoặc hồ sơ) sau khi hết tháng thì tính một lần rồi lưu lại.
 */
export function closeFinishedAwardMonths(now: number = Date.now()): Promise<void> {
  const due = finishedAwardMonths(now).filter(month => !closed.has(month));
  if (!due.length) return Promise.resolve();
  closing ??= (async () => {
    const done = await closedAwardSeasons();
    for (const month of due) {
      if (!done.has(month)) await saveAwardSeason(month, await monthWinners(month));
      closed.add(month);
    }
  })().finally(() => {
    closing = null;
  });
  return closing;
}

/** Chỉ dùng trong test. */
export function resetClosedAwardMonths() {
  closed.clear();
  closing = null;
}
