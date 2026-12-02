import type { SolveHistoryEntry } from "@/lib/solveHistory";
import { LESSONS, type LearnLesson, type StageId } from "./curriculum";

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
    const known = new Set(LESSONS.map(lesson => lesson.id));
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
export function nextLesson(progress: LearnProgress): LearnLesson | null {
  return LESSONS.find(lesson => !progress.done.includes(lesson.id)) ?? null;
}

export function stageProgress(progress: LearnProgress, stage: StageId) {
  const lessons = LESSONS.filter(lesson => lesson.stage === stage);
  return { done: lessons.filter(lesson => progress.done.includes(lesson.id)).length, total: lessons.length };
}

export type Milestone = { met: boolean; have: number; need: number };

const solveMs = (entry: SolveHistoryEntry): number | null =>
  entry.penalty === "DNF" ? null : entry.elapsedMs + (entry.penalty === "+2" ? 2000 : 0);

/** Các lượt 3×3 gần nhất, mới trước. */
function recentThreeByThree(history: readonly SolveHistoryEntry[], count: number): SolveHistoryEntry[] {
  return history
    .filter(entry => !entry.eventId || entry.eventId === "333")
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, count);
}

/** Số lượt gần nhất liên tiếp (tối đa `need`) nhanh hơn `limitMs`, không DNF. */
function streakUnder(history: readonly SolveHistoryEntry[], limitMs: number, need: number): Milestone {
  let have = 0;
  for (const entry of recentThreeByThree(history, need)) {
    const time = solveMs(entry);
    if (time === null || time >= limitMs) break;
    have += 1;
  }
  return { met: have >= need, have, need };
}

/** Ao5: bỏ nhanh nhất và chậm nhất, trung bình ba lượt còn lại (một DNF được tính là lượt chậm nhất). */
export function averageOfFive(history: readonly SolveHistoryEntry[]): number | null {
  const recent = recentThreeByThree(history, 5);
  if (recent.length < 5) return null;
  const times = recent.map(solveMs);
  if (times.filter(time => time === null).length > 1) return null;
  const valid = times.filter((time): time is number => time !== null).sort((a, b) => a - b);
  const middle = valid.length === 5 ? valid.slice(1, 4) : valid.slice(1);
  return middle.reduce((sum, time) => sum + time, 0) / 3;
}

export function milestoneFor(
  kind: "quiz" | "layerByLayer" | "transition" | "cfop",
  progress: LearnProgress,
  history: readonly SolveHistoryEntry[],
): Milestone {
  switch (kind) {
    case "quiz":
      return { met: progress.quizBest >= QUIZ_PASS, have: progress.quizBest, need: QUIZ_PASS };
    case "layerByLayer":
      return streakUnder(history, 120_000, 5);
    case "transition":
      return streakUnder(history, 60_000, 5);
    case "cfop": {
      const average = averageOfFive(history);
      return { met: average !== null && average < 30_000, have: average === null ? 0 : 1, need: 1 };
    }
  }
}
