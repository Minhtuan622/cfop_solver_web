import { describe, expect, it } from "vitest";
import { caseStudyKey, type CaseStudyRecord } from "@/lib/caseStudy";
import {
  NEW_CASES_PER_DAY,
  STUDY_PATH,
  pathProgress,
  startStepId,
  stepCases,
  todayPlan,
} from "./studyPath";

const DAY = 86_400_000;
const NOW = 1_800_000_000_000;

function record(item: { family: string; id: string; group: string }, dueAt: number, extra: Partial<CaseStudyRecord> = {}): CaseStudyRecord {
  return {
    key: caseStudyKey(item as never),
    family: item.family,
    group: item.group,
    id: item.id,
    attempts: 1,
    lapses: 0,
    averageMs: 4000,
    lastMs: 4000,
    intervalDays: 2,
    dueAt,
    lastReviewedAt: dueAt - 2 * DAY,
    lastGrade: "good",
    ...extra,
  };
}

/** Đã học xong các case: có bản ghi, lịch ôn còn xa. */
const learned = (items: { family: string; id: string; group: string }[]) =>
  Object.fromEntries(items.map(item => [caseStudyKey(item as never), record(item, NOW + 9 * DAY)]));

describe("lộ trình học", () => {
  it("đi PLL trước, rồi OLL, F2L, cuối cùng là bộ nâng cao", () => {
    expect(STUDY_PATH.map(step => step.id)).toEqual(["pll", "oll", "f2l", "advanced"]);
    expect(stepCases("pll")).toHaveLength(21);
    expect(stepCases("oll")).toHaveLength(57);
    expect(stepCases("f2l")).toHaveLength(164);
    expect(stepCases("advanced")).toHaveLength(0);
  });

  it("người mới bắt đầu ở PLL với tiến độ 0", () => {
    const progress = pathProgress(new Set());
    expect(progress.find(step => step.id === "pll")).toEqual({ id: "pll", mastered: 0, total: 21, due: 0 });
    expect(startStepId(progress)).toBe("pll");
  });

  it("đếm đã thuộc theo từng bước và không lẫn case OH vào PLL/OLL", () => {
    const pll = stepCases("pll");
    const mastered = new Set([caseStudyKey(pll[0]!), caseStudyKey(pll[1]!), "oh-pll:OH-PLL-T", "oh-oll:OH-OLL-26"]);
    const progress = pathProgress(mastered);
    expect(progress.find(step => step.id === "pll")!.mastered).toBe(2);
    expect(progress.find(step => step.id === "oll")!.mastered).toBe(0);
  });

  it("xong PLL thì chuyển sang OLL; xong cả ba bước thì sang nâng cao", () => {
    const keys = (id: "pll" | "oll" | "f2l") => stepCases(id).map(caseStudyKey);
    const pll = stepCases("pll");
    expect(startStepId(pathProgress(new Set(keys("pll")), learned(pll), NOW))).toBe("oll");
    const all = [...pll, ...stepCases("oll"), ...stepCases("f2l")];
    const done = new Set([...keys("pll"), ...keys("oll"), ...keys("f2l")]);
    expect(startStepId(pathProgress(done, learned(all), NOW))).toBe("advanced");
  });

  it("ưu tiên bước có case đến hạn ôn trước khi học thêm", () => {
    const pll = stepCases("pll");
    const oll = stepCases("oll");
    const mastered = new Set([...pll.map(caseStudyKey), caseStudyKey(oll[0]!)]);
    const records = { ...learned(pll), [caseStudyKey(oll[0]!)]: record(oll[0]!, NOW - 3 * DAY) };
    const progress = pathProgress(mastered, records, NOW);
    expect(progress.find(step => step.id === "oll")!.due).toBe(1);
    expect(startStepId(progress)).toBe("oll");
  });

  it("kế hoạch hôm nay: số case cần ôn, tối đa 3 case mới, và số ngày quá hạn", () => {
    const pll = stepCases("pll");
    const mastered = new Set([caseStudyKey(pll[0]!), caseStudyKey(pll[1]!)]);
    const records = {
      [caseStudyKey(pll[0]!)]: record(pll[0]!, NOW - 2 * DAY),
      [caseStudyKey(pll[1]!)]: record(pll[1]!, NOW + 5 * DAY),
    };
    expect(todayPlan(pll, records, mastered, NOW)).toEqual({ due: 1, fresh: NEW_CASES_PER_DAY, overdueDays: 2 });
  });

  it("bộ còn ít case chưa học thì số case mới không vượt quá số còn lại", () => {
    const pll = stepCases("pll");
    const mastered = new Set(pll.slice(0, 19).map(caseStudyKey));
    const records = Object.fromEntries(pll.slice(0, 19).map(item => [caseStudyKey(item), record(item, NOW + 9 * DAY)]));
    expect(todayPlan(pll, records, mastered, NOW)).toEqual({ due: 0, fresh: 2, overdueDays: 0 });
  });

  it("case từng quên nhưng đã ôn xong, chưa tới hẹn lại thì không còn tính là cần ôn", () => {
    const pll = stepCases("pll").slice(0, 2);
    const mastered = new Set(pll.map(caseStudyKey));
    const records = {
      [caseStudyKey(pll[0]!)]: record(pll[0]!, NOW + 9 * DAY, { lapses: 3 }),
      [caseStudyKey(pll[1]!)]: record(pll[1]!, NOW - DAY),
    };
    expect(todayPlan(pll, records, mastered, NOW).due).toBe(1);
  });
});
