import { dailyDateKey, dailyStreak } from "../../shared/dailyChallenge";
import { deletePushSubscriptionById, listAccountDailyDateKeys, listDailyReminderSubscriptions, markDailyReminderSent } from "../db";

/** Giờ địa phương bắt đầu và kết thúc (không gồm) của khung được nhắc: tối, trước giờ yên lặng 22:00. */
export const DAILY_REMINDER_START_HOUR = 19;
export const DAILY_REMINDER_END_HOUR = 22;

export type DailyPushTarget = {
  id: number;
  endpoint: string;
  p256dh: string;
  auth: string;
  /** Chuỗi ngày đang giữ (tính đến hôm qua), 0 nếu chưa có. */
  streak: number;
  locale?: "vi" | "en";
};
export type DailyPushSender = (target: DailyPushTarget) => Promise<void>;
export type DailySweepResult = { sent: number; skipped: number; removed: number };

export function isDailyReminderHour(now: number, tzOffsetMinutes: number) {
  const hour = new Date(now - tzOffsetMinutes * 60_000).getUTCHours();
  return hour >= DAILY_REMINDER_START_HOUR && hour < DAILY_REMINDER_END_HOUR;
}

/**
 * Nhắc thử thách hằng ngày cho người đã bật. Điều kiện cho mỗi thiết bị:
 * 1. đang trong khung 19:00 đến 22:00 giờ địa phương của thiết bị;
 * 2. hôm nay (ngày thử thách) chưa nộp kết quả nào;
 * 3. hôm nay chưa được nhắc (mỗi ngày một lần, kể cả khi người dùng đã giải sau đó).
 * Người đã giải hôm nay được đánh dấu là đã xử lý để không phải kiểm tra lại trong ngày.
 */
export async function runDailyReminderSweep(send: DailyPushSender, now = Date.now()): Promise<DailySweepResult> {
  const result: DailySweepResult = { sent: 0, skipped: 0, removed: 0 };
  const today = dailyDateKey(now);
  for (const row of await listDailyReminderSubscriptions(today)) {
    if (!isDailyReminderHour(now, row.tzOffsetMinutes)) {
      result.skipped += 1;
      continue;
    }
    const played = await listAccountDailyDateKeys(row.accountId);
    if (played.includes(today)) {
      await markDailyReminderSent(row.id, today);
      result.skipped += 1;
      continue;
    }
    try {
      await send({ id: row.id, endpoint: row.endpoint, p256dh: row.p256dh, auth: row.auth, streak: dailyStreak(played, today), locale: row.locale === "en" ? "en" : "vi" });
      await markDailyReminderSent(row.id, today);
      result.sent += 1;
    } catch (error) {
      const status = (error as { statusCode?: number }).statusCode;
      if (status === 404 || status === 410) {
        await deletePushSubscriptionById(row.id);
        result.removed += 1;
      } else {
        result.skipped += 1;
      }
    }
  }
  return result;
}
