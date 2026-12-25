/**
 * Kinh nghiệm nuôi linh vật, tính lại từ dữ liệu đã đồng bộ (lượt giải, bài đã học, lượt ôn công thức)
 * nên không cần kho riêng và người dùng cũ được cộng cả phần đã luyện trước đây.
 */
import type { TimerEventId } from "@shared/timerEvents";
import { TRACKS, lessonsOfTrack } from "@/features/learn/lib/curriculum";
import { readLearnProgress } from "@/features/learn/lib/progress";
import { readStoredJson } from "./browserStorage";

/** Kinh nghiệm cho một lượt bấm giờ: khối càng lâu, càng khó thì càng nhiều. */
export const SOLVE_XP: Record<TimerEventId, number> = {
  "222": 5, "333": 10, "333oh": 15, "333bf": 30, "333fm": 50, "333mbf": 20,
  "444": 25, "444bf": 80, "555": 40, "555bf": 140, "666": 60, "777": 80,
  pyram: 5, skewb: 6, minx: 30, fto: 15, sq1: 15, clock: 6,
};

/** Học xong một bài được gấp ba một lượt giải của loại khối đó. */
export const lessonXp = (event: TimerEventId) => SOLVE_XP[event] * 3;
/** Ôn một công thức được một phần năm lượt giải. */
const reviewXp = (event: TimerEventId) => Math.ceil(SOLVE_XP[event] / 5);

/** Kho ôn công thức nào thuộc loại khối nào. */
const STUDY_STORES: readonly (readonly [string, TimerEventId])[] = [
  ["4x4parity", "444"], ["5x5l2e", "555"], ["bld", "333bf"], ["cfop", "333"], ["fto-2-look-l3t", "fto"], ["fto-l3t", "fto"],
  ["last-layer", "333"], ["pyraminx", "pyram"], ["roux", "333"], ["skewb", "skewb"], ["sq1", "sq1"], ["twobytwo", "222"],
];

type Solve = { eventId?: string; penalty: string; multiBlind?: { solved: number } };

/** DNF không được tính; MBLD tính theo số khối giải được. */
export function solveXp(entry: Solve): number {
  if (entry.penalty === "DNF") return 0;
  const event = (entry.eventId && entry.eventId in SOLVE_XP ? entry.eventId : "333") as TimerEventId;
  return event === "333mbf" ? SOLVE_XP[event] * Math.max(0, entry.multiBlind?.solved ?? 0) : SOLVE_XP[event];
}

export const solvesXp = (entries: readonly Solve[]) => entries.reduce((sum, entry) => sum + solveXp(entry), 0);

/** Phần kinh nghiệm từ việc học: bài đã xong và các lượt chấm khi ôn. */
export function studyXp(): number {
  const done = new Set(readLearnProgress().done);
  const lessons = TRACKS.reduce((sum, track) => sum + lessonsOfTrack(track).filter(lesson => done.has(lesson.id)).length * lessonXp(track), 0);
  return STUDY_STORES.reduce((sum, [name, event]) => {
    const stored = readStoredJson<{ records?: Record<string, { attempts?: unknown }> } | null>(`cfop-${name}-study-v1`, null);
    const attempts = Object.values(stored?.records ?? {}).reduce((total, record) => total + (Number(record?.attempts) || 0), 0);
    return sum + attempts * reviewXp(event);
  }, lessons);
}

/** Tổng kinh nghiệm để đạt cấp `level`: cấp 2 cần 50, mỗi cấp sau cần thêm 50 so với cấp trước. */
export const xpForLevel = (level: number) => 25 * (level - 1) * level;
export const levelOf = (xp: number) => Math.floor((1 + Math.sqrt(1 + (4 * Math.max(0, xp)) / 25)) / 2);
