import { describe, expect, it } from "vitest";
import type { SolveHistoryEntry } from "@/lib/solveHistory";
import { LESSONS } from "./curriculum";
import {
  EMPTY_PROGRESS,
  QUIZ_PASS,
  averageOfFive,
  milestoneFor,
  nextLesson,
  recordQuiz,
  stageProgress,
  toggleLesson,
} from "./progress";

const solve = (seconds: number, createdAt: number, extra: Partial<SolveHistoryEntry> = {}) =>
  ({ id: String(createdAt), createdAt, elapsedMs: seconds * 1000, penalty: "none", eventId: "333", ...extra }) as SolveHistoryEntry;

describe("tiến độ học", () => {
  it("bài tiếp theo là bài đầu tiên chưa xong", () => {
    expect(nextLesson(EMPTY_PROGRESS)?.id).toBe(LESSONS[0]!.id);
    const progress = toggleLesson(EMPTY_PROGRESS, LESSONS[0]!.id);
    expect(nextLesson(progress)?.id).toBe(LESSONS[1]!.id);
    expect(toggleLesson(progress, LESSONS[0]!.id).done).toEqual([]);
  });

  it("điểm kiểm tra đủ ngưỡng thì tự đánh dấu bài kiểm tra", () => {
    expect(recordQuiz(EMPTY_PROGRESS, QUIZ_PASS - 1).done).not.toContain("s0-quiz");
    const passed = recordQuiz(EMPTY_PROGRESS, QUIZ_PASS);
    expect(passed.done).toContain("s0-quiz");
    expect(recordQuiz(passed, 3).quizBest).toBe(QUIZ_PASS);
  });

  it("đếm bài xong theo chặng", () => {
    const progress = toggleLesson(EMPTY_PROGRESS, "s1-daisy");
    expect(stageProgress(progress, 1).done).toBe(1);
    expect(stageProgress(progress, 0).done).toBe(0);
  });

  it("mốc 5 lượt liên tiếp dưới 2 phút", () => {
    const fast = [1, 2, 3, 4, 5].map(index => solve(100, index));
    expect(milestoneFor("layerByLayer", EMPTY_PROGRESS, fast).met).toBe(true);
    const slowLatest = [...fast, solve(130, 6)];
    expect(milestoneFor("layerByLayer", EMPTY_PROGRESS, slowLatest)).toMatchObject({ met: false, have: 0 });
    const dnf = [...fast.slice(1), solve(50, 6, { penalty: "DNF" })];
    expect(milestoneFor("layerByLayer", EMPTY_PROGRESS, dnf).met).toBe(false);
  });

  it("+2 được cộng vào thời gian và chỉ tính 3×3", () => {
    const history = [1, 2, 3, 4].map(index => solve(100, index));
    history.push(solve(119, 5, { penalty: "+2" }));
    expect(milestoneFor("layerByLayer", EMPTY_PROGRESS, history).met).toBe(false);
    history[4] = solve(10, 5, { eventId: "222" });
    expect(milestoneFor("layerByLayer", EMPTY_PROGRESS, history).have).toBe(4);
  });

  it("ao5 bỏ nhanh nhất và chậm nhất", () => {
    const history = [20, 25, 28, 30, 90].map((seconds, index) => solve(seconds, index));
    expect(averageOfFive(history)).toBeCloseTo(27667, -1);
    expect(milestoneFor("cfop", EMPTY_PROGRESS, history).met).toBe(true);
    expect(averageOfFive(history.slice(1))).toBeNull();
  });
});

describe("mốc đo bằng thời gian", () => {
  const solve = (elapsedMs: number, createdAt: number) =>
    ({ elapsedMs, createdAt, penalty: "none", eventId: "333bf" }) as never;
  it("kèm thời gian tốt nhất hiện tại, không có thì bỏ trống", () => {
    const progress = { done: [], quizBest: 0 };
    expect(milestoneFor("bfSpeed", progress, [solve(250_000, 1), solve(200_000, 2)])).toEqual({
      met: false,
      have: 0,
      need: 1,
      currentMs: 200_000,
    });
    expect(milestoneFor("bfSpeed", progress, []).currentMs).toBeUndefined();
  });
});
