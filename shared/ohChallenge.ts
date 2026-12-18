import { dailyDateKey, weekStartKey } from "./dailyChallenge";

/** Thử thách 3x3 OH hằng tuần trong nhóm: cả trang dùng chung 5 scramble mỗi tuần (thứ Hai đến Chủ nhật, giờ Việt Nam), xếp hạng theo Ao5. */
export const OH_CHALLENGE_EVENT = "333oh";
export const OH_CHALLENGE_ATTEMPTS = 5;
/** Một lượt quá 10 phút thì coi như nhập nhầm. */
export const OH_CHALLENGE_MAX_MS = 10 * 60 * 1000;
/** Cột xếp hạng lưu DNF bằng số lớn nhất để DNF luôn đứng cuối. */
export const OH_DNF_RANK_MS = 2_147_483_647;

export type OhPenalty = "none" | "+2" | "DNF";
export type OhAttempt = { elapsedMs: number; penalty: OhPenalty };

export function ohWeekStart(now: number | Date = Date.now()) {
  return weekStartKey(dailyDateKey(now));
}

/** Lúc tuần thử thách kết thúc: 00:00 thứ Hai tuần sau, giờ Việt Nam. */
export function ohWeekEndsAt(weekStart: string) {
  return new Date(Date.parse(`${weekStart}T00:00:00Z`) + 7 * 86_400_000 - 7 * 3_600_000);
}

export function ohAttemptMs(attempt: OhAttempt) {
  return attempt.penalty === "DNF" ? null : attempt.elapsedMs + (attempt.penalty === "+2" ? 2000 : 0);
}

/** Ao5 kiểu WCA: bỏ lượt nhanh nhất và chậm nhất, lấy trung bình ba lượt giữa; từ hai DNF trở lên là DNF. */
export function ohAverage(attempts: readonly OhAttempt[]) {
  if (attempts.length !== OH_CHALLENGE_ATTEMPTS) return null;
  const values = attempts.map(ohAttemptMs);
  if (values.filter(value => value === null).length >= 2) return null;
  const sorted = values.map(value => value ?? Number.POSITIVE_INFINITY).sort((a, b) => a - b);
  const middle = sorted.slice(1, -1);
  // Làm tròn tới phần trăm giây như WCA.
  return Math.round(middle.reduce((sum, value) => sum + value, 0) / middle.length / 10) * 10;
}

export function ohBest(attempts: readonly OhAttempt[]) {
  const values = attempts.map(ohAttemptMs).filter((value): value is number => value !== null);
  return values.length ? Math.min(...values) : null;
}

/** Đọc thời gian người dùng gõ: "12.34", "1:02.34", "12.34+" (bị +2) hoặc "DNF". */
export function parseOhTime(raw: string): OhAttempt | null {
  const text = raw.trim().toUpperCase().replace(",", ".");
  if (text === "DNF") return { elapsedMs: 0, penalty: "DNF" };
  const match = /^(?:(\d{1,2}):)?(\d{1,3})(?:\.(\d{1,3}))?(\+)?$/.exec(text);
  if (!match) return null;
  const minutes = Number(match[1] ?? 0);
  const seconds = Number(match[2]);
  if (match[1] && seconds >= 60) return null;
  const fraction = Number((match[3] ?? "0").padEnd(3, "0"));
  const elapsedMs = (minutes * 60 + seconds) * 1000 + fraction;
  if (elapsedMs <= 0 || elapsedMs > OH_CHALLENGE_MAX_MS) return null;
  return { elapsedMs, penalty: match[4] ? "+2" : "none" };
}
