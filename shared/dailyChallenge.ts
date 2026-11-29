/** Thử thách hằng ngày: mọi người cùng một scramble mỗi ngày (UTC), mỗi tài khoản một lượt chính thức cho mỗi event. */
export const DAILY_EVENTS = ["222", "333", "333oh", "444", "pyram", "skewb"] as const;
export type DailyEventId = (typeof DAILY_EVENTS)[number];

export function isDailyEvent(value: string): value is DailyEventId {
  return (DAILY_EVENTS as readonly string[]).includes(value);
}

/** Ngày theo UTC dạng YYYY-MM-DD. */
export function dailyDateKey(now: number | Date = Date.now()) {
  return new Date(now).toISOString().slice(0, 10);
}

export function isDateKey(value: string) {
  const time = Date.parse(`${value}T00:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(time) && dailyDateKey(time) === value;
}

export function previousDateKey(dateKey: string) {
  return dailyDateKey(Date.parse(`${dateKey}T00:00:00Z`) - 86_400_000);
}

/** Số ngày liên tiếp kết thúc ở hôm nay (hoặc hôm qua nếu hôm nay chưa chơi). */
export function dailyStreak(dateKeys: readonly string[], today: string) {
  const played = new Set(dateKeys);
  let cursor = played.has(today) ? today : previousDateKey(today);
  let streak = 0;
  while (played.has(cursor)) {
    streak += 1;
    cursor = previousDateKey(cursor);
  }
  return streak;
}

export function longestDailyStreak(dateKeys: readonly string[]) {
  const sorted = Array.from(new Set(dateKeys)).sort();
  let best = 0;
  let run = 0;
  let before = "";
  for (const key of sorted) {
    run = before && previousDateKey(key) === before ? run + 1 : 1;
    best = Math.max(best, run);
    before = key;
  }
  return best;
}
