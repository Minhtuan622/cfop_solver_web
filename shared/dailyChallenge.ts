/** Thử thách hằng ngày: mọi người cùng một scramble mỗi ngày (giờ Việt Nam), mỗi tài khoản một lượt chính thức cho mỗi event. */
export const DAILY_EVENTS = ["222", "333", "333oh", "444", "555", "666", "777", "pyram", "skewb", "minx", "sq1", "clock", "fto"] as const;
export type DailyEventId = (typeof DAILY_EVENTS)[number];

export function isDailyEvent(value: string): value is DailyEventId {
  return (DAILY_EVENTS as readonly string[]).includes(value);
}

/** Ngày đổi lúc 00:00 giờ Việt Nam (UTC+7, không có giờ mùa hè). */
export const DAILY_UTC_OFFSET_HOURS = 7;

/** Ngày theo giờ Việt Nam dạng YYYY-MM-DD. */
export function dailyDateKey(now: number | Date = Date.now()) {
  return new Date(new Date(now).getTime() + DAILY_UTC_OFFSET_HOURS * 3_600_000).toISOString().slice(0, 10);
}

/** Giải trước nửa đêm mà bấm nộp ngay sau đó: còn từng này thời gian để tính cho ngày cũ. */
export const DAILY_LATE_SUBMIT_MS = 10 * 60_000;

/**
 * Ngày mà một lượt nộp lúc `now` được tính vào. `solvedOn` là ngày của scramble đã giải
 * (bản cũ của web không gửi: tính cho hôm nay). Trả null khi lượt đã quá hạn nộp.
 */
export function dailySubmitDay(solvedOn: string | undefined, now: number = Date.now()) {
  const today = dailyDateKey(now);
  if (!solvedOn || solvedOn === today) return today;
  const sinceMidnight = (now + DAILY_UTC_OFFSET_HOURS * 3_600_000) % 86_400_000;
  return solvedOn === previousDateKey(today) && sinceMidnight <= DAILY_LATE_SUBMIT_MS ? solvedOn : null;
}

export function isDateKey(value: string) {
  const time = Date.parse(`${value}T00:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === value;
}

export function previousDateKey(dateKey: string) {
  return new Date(Date.parse(`${dateKey}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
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

/** Ngày thứ Hai của tuần chứa `dateKey` (tuần tính từ thứ Hai đến Chủ nhật, theo lịch của ngày thử thách). */
export function weekStartKey(dateKey: string) {
  const day = new Date(`${dateKey}T00:00:00Z`).getUTCDay();
  const sinceMonday = (day + 6) % 7;
  return new Date(Date.parse(`${dateKey}T00:00:00Z`) - sinceMonday * 86_400_000).toISOString().slice(0, 10);
}

export type DailyPeriod = "day" | "week";

/** Số ngày trước có thể xem lại bảng xếp hạng và scramble. */
export const DAILY_PAST_DAYS = 7;

/** Các ngày trước hôm nay, mới nhất trước. */
export function pastDateKeys(today: string, count = DAILY_PAST_DAYS) {
  const keys: string[] = [];
  let cursor = today;
  for (let index = 0; index < count; index += 1) {
    cursor = previousDateKey(cursor);
    keys.push(cursor);
  }
  return keys;
}

/** Còn bao nhiêu mili giây tới lúc đổi ngày thử thách (00:00 giờ Việt Nam). */
export function msUntilNextDailyDay(now: number = Date.now()) {
  const day = 86_400_000;
  const local = now + DAILY_UTC_OFFSET_HOURS * 3_600_000;
  return day - (((local % day) + day) % day);
}
