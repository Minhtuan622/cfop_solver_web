/** Nội dung cho bảng tin không phụ thuộc người dùng khác: công thức của ngày và tổng kết tuần luyện tập. */

const DAY_MS = 24 * 60 * 60 * 1000;

/** Số ngày kể từ 1/1/1970 theo giờ máy người dùng, để "của ngày" đổi lúc nửa đêm của họ. */
export function localDayNumber(now: Date) {
  return Math.floor((now.getTime() - now.getTimezoneOffset() * 60_000) / DAY_MS);
}

/** Một phần tử cố định trong ngày: ai mở trong cùng ngày cũng thấy giống nhau, qua ngày thì đổi. */
export function pickOfTheDay<T>(items: readonly T[], now: Date): T | null {
  if (!items.length) return null;
  // Nhân với số nguyên tố để hai ngày liền nhau không rơi vào hai case cạnh nhau trong danh sách.
  const index = (localDayNumber(now) * 37) % items.length;
  return items[(index + items.length) % items.length] ?? null;
}

export type WeekSolve = { createdAt: number; timeMs: number | null };

export type WeekSummary = {
  /** Số lần giải trong 7 ngày gần nhất. */
  count: number;
  /** Số lần giải trong 7 ngày trước đó, để so. */
  previousCount: number;
  /** Lần giải nhanh nhất trong 7 ngày gần nhất (bỏ DNF). */
  best: number | null;
  /** Số ngày có luyện trong 7 ngày gần nhất. */
  activeDays: number;
};

export function weekSummary(solves: readonly WeekSolve[], now: Date): WeekSummary {
  const end = now.getTime();
  const weekStart = end - 7 * DAY_MS;
  const previousStart = end - 14 * DAY_MS;
  const today = localDayNumber(now);
  let count = 0;
  let previousCount = 0;
  let best: number | null = null;
  const days = new Set<number>();
  for (const solve of solves) {
    if (solve.createdAt > end) continue;
    if (solve.createdAt > weekStart) {
      count += 1;
      days.add(localDayNumber(new Date(solve.createdAt)));
      if (solve.timeMs !== null && (best === null || solve.timeMs < best)) best = solve.timeMs;
    } else if (solve.createdAt > previousStart) {
      previousCount += 1;
    }
  }
  return { count, previousCount, best, activeDays: [...days].filter(day => day > today - 7).length };
}

/** Thời gian giải gọn như cuber viết: 9.87, 1:02.34. */
export function formatCubeTime(ms: number) {
  const centis = Math.floor(ms / 10);
  const minutes = Math.floor(centis / 6000);
  const seconds = Math.floor(centis / 100) % 60;
  const rest = String(centis % 100).padStart(2, "0");
  return minutes ? `${minutes}:${String(seconds).padStart(2, "0")}.${rest}` : `${seconds}.${rest}`;
}
