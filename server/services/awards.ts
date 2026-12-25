import {
  FASTEST_AWARDS,
  IMPROVED_WINDOW,
  MIN_DILIGENT_DAYS,
  MIN_POST_REACTIONS,
  MIN_ROOM_WINS,
  MIN_VOTES,
  VOTE_AWARDS,
  fastestEvent,
  finishedAwardYears,
  yearDateRange,
  yearStartsAt,
  type DataAward,
} from "../../shared/awards";
import {
  awardVoteTally,
  closedAwardSeasons,
  dailyDaysPlayed,
  dailyFirstAndLastMeans,
  fastestDailySingles,
  mostReactedPosts,
  roomWinCounts,
  saveAwardSeason,
  type AwardScore,
  type AwardWinnerInput,
} from "../db";

/** Chỉ giữ những dòng bằng điểm đầu bảng, và điểm đó phải đạt mức tối thiểu. `rows` đã xếp tốt trước. */
export function topScorers<T extends { value: number }>(rows: readonly T[], minimum = 0): T[] {
  const best = rows[0];
  if (!best || best.value < minimum) return [];
  return rows.filter(row => row.value === best.value);
}

/** Mức tiến bộ từ đoạn đầu tới đoạn cuối, tính bằng phần vạn thời gian trung bình giảm được; chỉ lấy người nhanh hơn. */
export function improvements(rows: readonly { accountId: number; first: number; last: number }[]): AwardScore[] {
  return rows
    .flatMap(row => {
      const value = row.first ? Math.round(((row.first - row.last) / row.first) * 10_000) : 0;
      return value > 0 ? [{ accountId: row.accountId, value }] : [];
    })
    .sort((left, right) => right.value - left.value || left.accountId - right.accountId);
}

/** Người đang đứng đầu (hoặc đã thắng) từng giải web tự trao của một năm. */
export async function dataAwardLeaders(year: number): Promise<Record<DataAward, AwardScore[]>> {
  const { from, to } = yearDateRange(year);
  const start = new Date(yearStartsAt(year));
  const end = new Date(yearStartsAt(year + 1));
  const [singles, days, means, wins, posts] = await Promise.all([
    fastestDailySingles(from, to),
    dailyDaysPlayed(from, to),
    dailyFirstAndLastMeans(from, to, IMPROVED_WINDOW),
    roomWinCounts(start, end),
    mostReactedPosts(start, end),
  ]);
  const fastest = Object.fromEntries(
    FASTEST_AWARDS.map(category => {
      const eventId = fastestEvent(category);
      return [category, singles.filter(row => row.eventId === eventId).map(row => ({ accountId: row.accountId, value: row.value }))];
    })
  ) as Record<(typeof FASTEST_AWARDS)[number], AwardScore[]>;
  return {
    ...fastest,
    diligent: topScorers(days, MIN_DILIGENT_DAYS),
    improved: topScorers(improvements(means)),
    roomWins: topScorers(wins, MIN_ROOM_WINS),
    // Một giải một bài: bằng cảm xúc thì bài đăng trước nhận.
    topPost: topScorers(posts, MIN_POST_REACTIONS).slice(0, 1),
  };
}

async function yearWinners(year: number): Promise<AwardWinnerInput[]> {
  const [data, tally] = await Promise.all([dataAwardLeaders(year), awardVoteTally(year)]);
  const winners: AwardWinnerInput[] = Object.entries(data).flatMap(([category, rows]) =>
    rows.map(row => ({ category: category as DataAward, accountId: row.accountId, value: row.value, postId: row.postId ?? null }))
  );
  for (const category of VOTE_AWARDS) {
    const rows = tally.filter(row => row.category === category);
    winners.push(...topScorers(rows, MIN_VOTES).map(row => ({ category, name: row.name, value: row.value })));
  }
  return winners;
}

let closing: Promise<void> | null = null;
const closed = new Set<number>();

/**
 * Chốt giải những năm đã đóng bầu chọn mà chưa chốt. Không cần tác vụ định kỳ: lần đầu có người mở trang giải
 * (hoặc hồ sơ) sau đó thì tính một lần rồi lưu lại.
 */
export function closeFinishedAwardYears(now: number = Date.now()): Promise<void> {
  const due = finishedAwardYears(now).filter(year => !closed.has(year));
  if (!due.length) return Promise.resolve();
  closing ??= (async () => {
    const done = await closedAwardSeasons();
    for (const year of due) {
      if (!done.has(year)) await saveAwardSeason(year, await yearWinners(year));
      closed.add(year);
    }
  })().finally(() => {
    closing = null;
  });
  return closing;
}

/** Chỉ dùng trong test. */
export function resetClosedAwardYears() {
  closed.clear();
  closing = null;
}
