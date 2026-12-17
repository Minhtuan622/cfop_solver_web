import { dailyDateKey, dailyStreak } from "../../shared/dailyChallenge";
import { FEED_STREAK_MILESTONES, feedDayKey, type FeedCompetitionDetails, type FeedPbDetails } from "../../shared/feed";
import { accountsWithAutoPost, findFeedPostByDedupe, insertFeedPost, listAccountDailyResults, updateFeedPostDetails } from "../db";
import type { CompetitionFormat } from "./competition";
import { isFreePlayFormat } from "./competition";

/**
 * Tự đăng thành tích lên bảng tin. Mọi hàm ở đây không được làm hỏng việc chính (nộp kết quả, kết thúc phòng):
 * lỗi chỉ được ghi lại rồi bỏ qua.
 */
function quietly(label: string, task: () => Promise<unknown>) {
  return task().catch(error => console.warn(`[feed] ${label} failed:`, error));
}

type FinishedRoom = { id: number; name: string; eventId: string; format: CompetitionFormat };
type Standing = { accountId: number; rank: number; score?: number | null };

/** Phòng thi có thể thức (không phải Multiplayer tự do) kết thúc với ít nhất hai người có kết quả: mỗi người một bài. */
export function postCompetitionFinished(room: FinishedRoom, loadStandings: () => Promise<Standing[]>) {
  if (isFreePlayFormat(room.format)) return Promise.resolve();
  return quietly("competition", async () => {
    const standings = await loadStandings();
    if (standings.length < 2) return;
    const enabled = await accountsWithAutoPost(standings.map(player => player.accountId));
    for (const player of standings) {
      if (!enabled.has(player.accountId)) continue;
      const details: FeedCompetitionDetails = {
        roomName: room.name,
        eventId: room.eventId,
        format: room.format,
        rank: player.rank,
        players: standings.length,
        scoreMs: room.eventId === "333mbf" ? null : player.score ?? null,
      };
      await insertFeedPost({ accountId: player.accountId, kind: "competition", details, text: "", dedupeKey: `room:${room.id}` });
    }
  });
}

/** Sau khi nộp thử thách hằng ngày: chuỗi ngày vừa chạm một mốc (7, 30, 100, 365) thì đăng. */
export function postDailyStreak(accountId: number) {
  return quietly("streak", async () => {
    const enabled = await accountsWithAutoPost([accountId]);
    if (!enabled.has(accountId)) return;
    const today = dailyDateKey();
    const days = (await listAccountDailyResults(accountId)).map(row => row.dateKey);
    const streak = dailyStreak(days, today);
    if (!(FEED_STREAK_MILESTONES as readonly number[]).includes(streak)) return;
    await insertFeedPost({ accountId, kind: "streak", details: { days: streak }, text: "", dedupeKey: `streak:${streak}:${today}` });
  });
}

/**
 * PB từ máy bấm giờ (lịch sử giải nằm ở máy người dùng). Mỗi nội dung và loại kỷ lục chỉ một bài mỗi ngày:
 * PB tốt hơn trong cùng ngày thì sửa bài cũ. Trả về true nếu có bài mới hoặc bài được cập nhật.
 */
export async function shareRecord(accountId: number, record: FeedPbDetails, now = Date.now()) {
  const enabled = await accountsWithAutoPost([accountId]);
  if (!enabled.has(accountId)) return false;
  const dedupeKey = `pb:${record.eventId}:${record.record}:${feedDayKey(now)}`;
  const existing = await findFeedPostByDedupe(accountId, dedupeKey);
  if (existing) {
    const previous = (existing.details as Partial<FeedPbDetails> | null)?.valueMs;
    if (typeof previous === "number" && previous <= record.valueMs) return false;
    await updateFeedPostDetails(existing.id, record);
    return true;
  }
  return (await insertFeedPost({ accountId, kind: "pb", details: record, text: "", dedupeKey })) !== null;
}
