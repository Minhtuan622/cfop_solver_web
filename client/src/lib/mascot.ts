/**
 * Linh vật con giáp ở trang chủ: lớn theo chuỗi ngày luyện (bấm giờ hoặc ôn công thức) và ngủ khi bỏ vài ngày.
 * Con vật đổi theo năm âm lịch. Hiện mới vẽ ngựa và dê: trước Tết 2028 cần vẽ thêm khỉ.
 */
import { dayKey } from "@/features/timer/lib/dailyDigest";
import { TET_DAYS } from "./season";

export type MascotAnimal = "horse" | "goat";
export type MascotSize = 1 | 2 | 3;

/** Chuỗi đủ số ngày này thì lên khối 2×2, rồi 3×3. */
export const MASCOT_GROWTH_DAYS = [7, 30] as const;
/** Nghỉ từ chừng này ngày thì linh vật ngủ. */
const SLEEP_AFTER_DAYS = 3;

export type MascotState = {
  size: MascotSize;
  /** Chuỗi đang giữ; 0 khi đã đứt. */
  streak: number;
  /** Số ngày từ lần luyện gần nhất tới hôm nay; null khi chưa luyện lần nào. */
  gap: number | null;
  sleeping: boolean;
  /** Còn bao nhiêu ngày thì lớn lên; null khi đã lớn hết hoặc chuỗi vừa đứt. */
  daysToGrow: number | null;
};

export function mascotAnimal(date: Date): MascotAnimal {
  const [month, day] = TET_DAYS[2027];
  return date >= new Date(2027, month - 1, day) ? "goat" : "horse";
}

export function mascotState(days: Iterable<string>, now = new Date()): MascotState {
  const set = new Set(days);
  // Giữa trưa để lùi từng ngày không lệch khi đổi giờ mùa hè.
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
  const today = dayKey(cursor.getTime());
  let last = "";
  for (const day of set) if (day <= today && day > last) last = day;

  let gap: number | null = null;
  let run = 0;
  if (last) {
    const [year, month, date] = last.split("-").map(Number);
    const at = new Date(year, month - 1, date, 12);
    gap = Math.round((cursor.getTime() - at.getTime()) / 86_400_000);
    while (set.has(dayKey(at.getTime()))) {
      run += 1;
      at.setDate(at.getDate() - 1);
    }
  }

  // Chuỗi vừa đứt thì giữ cỡ cũ tới khi luyện lại, không co lại trước mắt người dùng.
  const [mid, big] = MASCOT_GROWTH_DAYS;
  const size: MascotSize = run >= big ? 3 : run >= mid ? 2 : 1;
  const streak = gap !== null && gap <= 1 ? run : 0;
  const target = MASCOT_GROWTH_DAYS.find(goal => streak < goal);
  return {
    size,
    streak,
    gap,
    sleeping: gap !== null && gap >= SLEEP_AFTER_DAYS,
    daysToGrow: target === undefined || (gap !== null && streak === 0) ? null : target - streak,
  };
}
