/**
 * Linh vật con giáp ở trang chủ: lên cấp nhờ kinh nghiệm (xem `mascotXp`), lớn từ khối 1×1 tới 7×7,
 * và ngủ khi bỏ luyện vài ngày. Con vật đổi theo năm âm lịch.
 */
import { dayKey } from "@/features/timer/lib/dailyDigest";
import { levelOf } from "./mascotXp";
import { TET_DAYS } from "./season";

/** Theo thứ tự con giáp, bắt đầu từ ngựa (năm Bính Ngọ 2026). */
export const MASCOT_ANIMALS = ["horse", "goat", "monkey", "rooster", "dog", "pig", "rat", "buffalo", "tiger", "cat", "dragon", "snake"] as const;
export type MascotAnimal = (typeof MASCOT_ANIMALS)[number];
export type MascotSize = 1 | 2 | 3 | 4 | 5 | 6 | 7;

/** Cấp cần đạt để lên khối 1×1, 2×2 ... 7×7. */
export const MASCOT_SIZE_LEVELS: readonly number[] = [1, 3, 6, 10, 15, 22, 30];
/** Nghỉ từ chừng này ngày thì linh vật ngủ. */
const SLEEP_AFTER_DAYS = 3;

/** Mùng 1 Tết Việt Nam ngoài bảng của `season`, [tháng, ngày]. */
const MORE_TET_DAYS: Record<number, readonly [number, number]> = {
  2026: [2, 17],
  2033: [1, 31],
  2034: [2, 19],
  2035: [2, 8],
  2036: [1, 28],
  2037: [2, 15],
  2038: [2, 4],
};

/** Ngày đầu năm âm lịch rơi vào năm dương `year`; năm ngoài bảng thì lấy gần đúng 5/2. */
export function lunarNewYear(year: number): Date {
  const [month, day] = TET_DAYS[year] ?? MORE_TET_DAYS[year] ?? [2, 5];
  return new Date(year, month - 1, day);
}

export function mascotAnimal(date: Date): MascotAnimal {
  const year = date.getFullYear() - (date < lunarNewYear(date.getFullYear()) ? 1 : 0);
  return MASCOT_ANIMALS[(((year - 2026) % 12) + 12) % 12]!;
}

export type MascotState = {
  xp: number;
  level: number;
  size: MascotSize;
  /** Cấp để lên cỡ khối kế tiếp; null khi đã là 7×7. */
  nextSizeLevel: number | null;
  /** Chuỗi ngày đang giữ; 0 khi đã đứt. */
  streak: number;
  /** Số ngày từ lần luyện gần nhất tới hôm nay; null khi chưa luyện lần nào. */
  gap: number | null;
  sleeping: boolean;
};

export function mascotState(days: Iterable<string>, xp: number, now = new Date()): MascotState {
  const set = new Set(days);
  // Giữa trưa để lùi từng ngày không lệch khi đổi giờ mùa hè.
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
  const today = dayKey(cursor.getTime());
  let last = "";
  for (const day of set) if (day <= today && day > last) last = day;

  let gap: number | null = null;
  let run = 0;
  if (last) {
    const [year, month, date] = last.split("-").map(Number) as [number, number, number];
    const at = new Date(year, month - 1, date, 12);
    gap = Math.round((cursor.getTime() - at.getTime()) / 86_400_000);
    while (set.has(dayKey(at.getTime()))) {
      run += 1;
      at.setDate(at.getDate() - 1);
    }
  }

  const level = levelOf(xp);
  const size = MASCOT_SIZE_LEVELS.filter(need => level >= need).length as MascotSize;
  return {
    xp,
    level,
    size,
    nextSizeLevel: MASCOT_SIZE_LEVELS[size] ?? null,
    streak: gap !== null && gap <= 1 ? run : 0,
    gap,
    sleeping: gap !== null && gap >= SLEEP_AFTER_DAYS,
  };
}
