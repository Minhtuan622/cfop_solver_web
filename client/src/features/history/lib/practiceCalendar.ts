/** Lịch luyện tập kiểu ô vuông: mỗi cột một tuần (thứ Hai đến Chủ nhật), mỗi ô một ngày theo giờ máy. */
export type PracticeDay = { key: string; time: number; count: number; level: 0 | 1 | 2 | 3 | 4; future: boolean };
/** busiest: ngày giải nhiều lượt nhất trong khung lịch (bằng nhau thì lấy ngày gần nhất). */
export type PracticeCalendar = { weeks: PracticeDay[][]; activeDays: number; total: number; longestRun: number; currentRun: number; busiest: PracticeDay | null };

const DAY = 86_400_000;

/** Ngày theo giờ máy dạng YYYY-MM-DD, dùng chung cho lịch và bộ lọc ngày của danh sách. */
export function localDayKey(time: number) {
  const date = new Date(time);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function startOfLocalDay(time: number) {
  const date = new Date(time);
  date.setHours(0, 0, 0, 0);
  return date.getTime();
}

/** Lùi về đầu ngày trước đó; cộng 12 giờ rồi làm tròn để không lệch khi đổi giờ mùa hè. */
function shiftDays(dayStart: number, days: number) {
  return startOfLocalDay(dayStart + days * DAY + DAY / 2);
}

function levelOf(count: number, top: number): PracticeDay["level"] {
  if (count <= 0) return 0;
  if (top <= 4) return Math.min(4, count) as PracticeDay["level"];
  const ratio = count / top;
  return ratio > 0.75 ? 4 : ratio > 0.5 ? 3 : ratio > 0.25 ? 2 : 1;
}

export function practiceCalendar(createdAt: readonly number[], now: number = Date.now(), weekCount = 26): PracticeCalendar {
  const counts = new Map<string, number>();
  for (const time of createdAt) {
    if (!Number.isFinite(time)) continue;
    const key = localDayKey(time);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const today = startOfLocalDay(now);
  const sinceMonday = (new Date(today).getDay() + 6) % 7;
  const firstMonday = shiftDays(today, -sinceMonday - (weekCount - 1) * 7);
  const weeks: PracticeDay[][] = [];
  let top = 0;
  let cursor = firstMonday;
  for (let week = 0; week < weekCount; week += 1) {
    const days: PracticeDay[] = [];
    for (let day = 0; day < 7; day += 1) {
      const key = localDayKey(cursor);
      const future = cursor > today;
      const count = future ? 0 : counts.get(key) ?? 0;
      top = Math.max(top, count);
      days.push({ key, time: cursor, count, level: 0, future });
      cursor = shiftDays(cursor, 1);
    }
    weeks.push(days);
  }
  let activeDays = 0;
  let total = 0;
  let longestRun = 0;
  let run = 0;
  let busiest: PracticeDay | null = null;
  for (const days of weeks) {
    for (const day of days) {
      day.level = levelOf(day.count, top);
      if (day.future) continue;
      if (day.count) {
        if (!busiest || day.count >= busiest.count) busiest = day;
        activeDays += 1;
        total += day.count;
        run += 1;
        longestRun = Math.max(longestRun, run);
      } else if (day.time !== today) run = 0;
    }
  }
  // Chuỗi hiện tại tính tới hôm nay, hoặc tới hôm qua nếu hôm nay chưa giải.
  let currentRun = 0;
  let check = counts.has(localDayKey(today)) ? today : shiftDays(today, -1);
  while (counts.has(localDayKey(check))) {
    currentRun += 1;
    check = shiftDays(check, -1);
  }
  return { weeks, activeDays, total, longestRun, currentRun, busiest };
}
