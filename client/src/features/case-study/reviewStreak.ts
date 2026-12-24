import { readStoredJson, writeStoredValue } from "@/lib/browserStorage";

const KEY = "cfop-review-days-v1";
const MAX_DAYS = 400;

const dayKey = (date: Date) => `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;

function readDays(): string[] {
  const value = readStoredJson<unknown>(KEY, []);
  return Array.isArray(value) ? value.filter((day): day is string => typeof day === "string") : [];
}

/** Các ngày đã ôn, viết "YYYY-MM-DD" để gộp được với ngày có lượt giải. */
export function readReviewDayKeys(): string[] {
  return readDays().map(day => day.split("-").map(part => part.padStart(2, "0")).join("-"));
}

/** Ghi hôm nay là ngày có ôn; trả về hàm gỡ lại (khi hoàn tác lượt chấm đầu tiên trong ngày). */
export function recordReviewDay(now = new Date()): () => void {
  const today = dayKey(now);
  const days = readDays();
  if (days.includes(today)) return () => {};
  writeStoredValue(KEY, JSON.stringify([...days, today].slice(-MAX_DAYS)));
  return () => writeStoredValue(KEY, JSON.stringify(readDays().filter(day => day !== today)));
}

/** Số ngày ôn liên tiếp tính tới hôm nay; hôm nay chưa ôn thì chuỗi tới hôm qua vẫn còn. */
export function reviewStreak(now = new Date()): number {
  const days = new Set(readDays());
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
  if (!days.has(dayKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (days.has(dayKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}
