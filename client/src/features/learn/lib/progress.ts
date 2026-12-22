import type { SolveHistoryEntry } from "@/lib/solveHistory";
import { ALL_LESSONS, lessonsOfTrack, type LearnLesson, type MilestoneKind, type StageId, type TrackId } from "./curriculum";

export const LEARN_PROGRESS_KEY = "cfop-learn-progress-v1";

export type LearnProgress = {
  /** Id các bài đã đánh dấu xong. */
  done: string[];
  /** Điểm cao nhất của bài kiểm tra ký hiệu (trên 10). */
  quizBest: number;
};

export const EMPTY_PROGRESS: LearnProgress = { done: [], quizBest: 0 };

export function readLearnProgress(): LearnProgress {
  try {
    const raw = window.localStorage.getItem(LEARN_PROGRESS_KEY);
    if (!raw) return EMPTY_PROGRESS;
    const value = JSON.parse(raw) as Partial<LearnProgress>;
    const known = new Set(ALL_LESSONS.map(lesson => lesson.id));
    return {
      done: Array.isArray(value.done) ? value.done.filter(id => known.has(id)) : [],
      quizBest: Number.isFinite(value.quizBest) ? Math.min(10, Math.max(0, Number(value.quizBest))) : 0,
    };
  } catch {
    return EMPTY_PROGRESS;
  }
}

export function writeLearnProgress(progress: LearnProgress): void {
  try {
    window.localStorage.setItem(LEARN_PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // Bộ nhớ trình duyệt bị chặn: tiến độ chỉ giữ trong phiên này.
  }
}

export function toggleLesson(progress: LearnProgress, id: string): LearnProgress {
  const done = progress.done.includes(id) ? progress.done.filter(item => item !== id) : [...progress.done, id];
  return { ...progress, done };
}

export function recordQuiz(progress: LearnProgress, score: number): LearnProgress {
  const quizBest = Math.max(progress.quizBest, score);
  const done = quizBest >= QUIZ_PASS && !progress.done.includes("s0-quiz") ? [...progress.done, "s0-quiz"] : progress.done;
  return { done, quizBest };
}

export const QUIZ_LENGTH = 10;
export const QUIZ_PASS = 8;

/** Bài đầu tiên chưa xong, theo thứ tự lộ trình; null khi đã xong hết. */
export function nextLesson(progress: LearnProgress, track: TrackId = "333"): LearnLesson | null {
  return lessonsOfTrack(track).find(lesson => !progress.done.includes(lesson.id)) ?? null;
}

export function stageProgress(progress: LearnProgress, stage: StageId, track: TrackId = "333") {
  const lessons = lessonsOfTrack(track).filter(lesson => lesson.stage === stage);
  return { done: lessons.filter(lesson => progress.done.includes(lesson.id)).length, total: lessons.length };
}

export type Milestone = {
  met: boolean;
  have: number;
  need: number;
  /** Ao5 hoặc thời gian tốt nhất hiện tại, cho mốc đo bằng thời gian. */
  currentMs?: number;
};

const solveMs = (entry: SolveHistoryEntry): number | null =>
  entry.penalty === "DNF" ? null : entry.elapsedMs + (entry.penalty === "+2" ? 2000 : 0);

/** Các lượt gần nhất của một event (mặc định 3×3), mới trước. */
function recentSolves(history: readonly SolveHistoryEntry[], count: number, eventId = "333"): SolveHistoryEntry[] {
  return history
    .filter(entry => (eventId === "333" ? !entry.eventId || entry.eventId === "333" : entry.eventId === eventId))
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, count);
}

/** Số lượt gần nhất liên tiếp (tối đa `need`) nhanh hơn `limitMs`, không DNF. */
function streakUnder(history: readonly SolveHistoryEntry[], limitMs: number, need: number, eventId = "333"): Milestone {
  let have = 0;
  for (const entry of recentSolves(history, need, eventId)) {
    const time = solveMs(entry);
    if (time === null || time >= limitMs) break;
    have += 1;
  }
  return { met: have >= need, have, need };
}

/** Ao5: bỏ nhanh nhất và chậm nhất, trung bình ba lượt còn lại (một DNF được tính là lượt chậm nhất). */
export function averageOfFive(history: readonly SolveHistoryEntry[], eventId = "333"): number | null {
  const recent = recentSolves(history, 5, eventId);
  if (recent.length < 5) return null;
  const times = recent.map(solveMs);
  if (times.filter(time => time === null).length > 1) return null;
  const valid = times.filter((time): time is number => time !== null).sort((a, b) => a - b);
  const middle = valid.length === 5 ? valid.slice(1, 4) : valid.slice(1);
  return middle.reduce((sum, time) => sum + time, 0) / 3;
}

/** Các lượt gần nhất của một event (mới trước), tối đa `count`. */
const lastSolves = (history: readonly SolveHistoryEntry[], count: number, eventId: string) =>
  [...history].filter(entry => entry.eventId === eventId).sort((a, b) => b.createdAt - a.createdAt).slice(0, count);

/** Số lượt không DNF trong `window` lượt gần nhất (BLD: đo tỉ lệ thành công). */
const successesIn = (history: readonly SolveHistoryEntry[], need: number, window: number, eventId: string): Milestone => {
  const have = lastSolves(history, window, eventId).filter(entry => solveMs(entry) !== null).length;
  return { met: have >= need, have: Math.min(have, need), need };
};

/** Có lượt nào không DNF nhanh hơn `limitMs` (trong toàn bộ lịch sử event). */
const bestUnder = (history: readonly SolveHistoryEntry[], limitMs: number, eventId: string): Milestone => {
  let best: number | null = null;
  for (const entry of history) {
    const time = entry.eventId === eventId ? solveMs(entry) : null;
    if (time !== null && (best === null || time < best)) best = time;
  }
  const met = best !== null && best < limitMs;
  return { met, have: met ? 1 : 0, need: 1, ...(best === null ? {} : { currentMs: best }) };
};

const averageUnder = (history: readonly SolveHistoryEntry[], limitMs: number, eventId: string): Milestone => {
  const average = averageOfFive(history, eventId);
  return {
    met: average !== null && average < limitMs,
    have: average === null ? 0 : 1,
    need: 1,
    ...(average === null ? {} : { currentMs: Math.round(average) }),
  };
};

/** Mốc đo bằng dữ liệu Bấm giờ của từng event; mốc không có ở đây là mốc cũ của 3×3 và 2×2 đến 7×7 (bên dưới). */
export type MilestoneRule =
  | { type: "streak"; eventId: string; limitMs: number; need: number }
  | { type: "average"; eventId: string; limitMs: number }
  | { type: "success"; eventId: string; need: number; window: number }
  | { type: "best"; eventId: string; limitMs: number };

export const EVENT_MILESTONES: Partial<Record<MilestoneKind, MilestoneRule>> = {
  ohBasic: { type: "streak", eventId: "333oh", limitMs: 120_000, need: 5 },
  ohSpeed: { type: "average", eventId: "333oh", limitMs: 60_000 },
  bfBasic: { type: "success", eventId: "333bf", need: 3, window: 10 },
  bfSpeed: { type: "best", eventId: "333bf", limitMs: 180_000 },
  bf4Basic: { type: "success", eventId: "444bf", need: 1, window: 10 },
  bf4Speed: { type: "best", eventId: "444bf", limitMs: 900_000 },
  bf5Basic: { type: "success", eventId: "555bf", need: 1, window: 10 },
  bf5Speed: { type: "best", eventId: "555bf", limitMs: 1_800_000 },
  pyBasic: { type: "streak", eventId: "pyram", limitMs: 90_000, need: 5 },
  pySpeed: { type: "average", eventId: "pyram", limitMs: 10_000 },
  skBasic: { type: "streak", eventId: "skewb", limitMs: 90_000, need: 5 },
  skSpeed: { type: "average", eventId: "skewb", limitMs: 15_000 },
  mxBasic: { type: "streak", eventId: "minx", limitMs: 600_000, need: 3 },
  mxSpeed: { type: "average", eventId: "minx", limitMs: 120_000 },
  ftBasic: { type: "streak", eventId: "fto", limitMs: 600_000, need: 3 },
  ftSpeed: { type: "average", eventId: "fto", limitMs: 90_000 },
  sqBasic: { type: "streak", eventId: "sq1", limitMs: 600_000, need: 3 },
  sqSpeed: { type: "average", eventId: "sq1", limitMs: 60_000 },
  ckBasic: { type: "streak", eventId: "clock", limitMs: 120_000, need: 5 },
  ckSpeed: { type: "average", eventId: "clock", limitMs: 20_000 },
};

/** Mốc dạng Ao5 hoặc "tốt nhất" không có tiến độ từng phần để hiển thị. */
export const isSingleStepMilestone = (kind: MilestoneKind): boolean => {
  const rule = EVENT_MILESTONES[kind];
  return rule ? rule.type === "average" || rule.type === "best" : /Speed$/.test(kind) || kind === "cfop";
};

function eventMilestone(rule: MilestoneRule, history: readonly SolveHistoryEntry[]): Milestone {
  switch (rule.type) {
    case "streak":
      return streakUnder(history, rule.limitMs, rule.need, rule.eventId);
    case "average":
      return averageUnder(history, rule.limitMs, rule.eventId);
    case "success":
      return successesIn(history, rule.need, rule.window, rule.eventId);
    case "best":
      return bestUnder(history, rule.limitMs, rule.eventId);
  }
}

export function milestoneFor(
  kind: MilestoneKind,
  progress: LearnProgress,
  history: readonly SolveHistoryEntry[],
  lessons: { done: number; total: number } = { done: 0, total: 0 },
): Milestone {
  const rule = EVENT_MILESTONES[kind];
  if (rule) return eventMilestone(rule, history);
  switch (kind) {
    case "quiz":
      return { met: progress.quizBest >= QUIZ_PASS, have: progress.quizBest, need: QUIZ_PASS };
    case "layerByLayer":
      return streakUnder(history, 120_000, 5);
    case "transition":
      return streakUnder(history, 60_000, 5);
    case "cfop":
      return averageUnder(history, 30_000, "333");
    case "lessons":
      return { met: lessons.total > 0 && lessons.done >= lessons.total, have: lessons.done, need: lessons.total };
    case "twoBasic":
      return streakUnder(history, 60_000, 5, "222");
    case "twoSpeed":
      return averageUnder(history, 10_000, "222");
    case "fourBasic":
      return streakUnder(history, 600_000, 3, "444");
    case "fourSpeed":
      return averageUnder(history, 120_000, "444");
    case "fiveBasic":
      return streakUnder(history, 900_000, 3, "555");
    case "fiveSpeed":
      return averageUnder(history, 240_000, "555");
    case "sixBasic":
      return streakUnder(history, 1_500_000, 3, "666");
    case "sixSpeed":
      return averageUnder(history, 420_000, "666");
    case "sevenBasic":
      return streakUnder(history, 2_100_000, 3, "777");
    case "sevenSpeed":
      return averageUnder(history, 600_000, "777");
    default:
      return { met: false, have: 0, need: 0 };
  }
}
