import { CFOP_CATALOG, type CfopCatalogCase } from "@/features/cfop/lib/cfopCatalog";
import { caseStudyKey, dueAndWeakCases, type CaseStudyRecord } from "@/lib/caseStudy";

/** Số case mới mỗi ngày gợi ý cho người mới. */
export const NEW_CASES_PER_DAY = 3;

export type StudyPathStepId = "pll" | "oll" | "f2l" | "advanced";

export type StudyPathStep = {
  id: StudyPathStepId;
  /** Họ case CFOP mà bước này luyện; `null` với bước nâng cao (mở Thư viện). */
  family: "pll" | "oll" | "f2l" | null;
  labelKey: string;
  descKey: string;
};

/** Lộ trình gợi ý cho người mới: PLL, rồi OLL, rồi F2L, sau đó là các bộ nâng cao. */
export const STUDY_PATH: readonly StudyPathStep[] = [
  { id: "pll", family: "pll", labelKey: "study.path.pll", descKey: "study.path.pllDesc" },
  { id: "oll", family: "oll", labelKey: "study.path.oll", descKey: "study.path.ollDesc" },
  { id: "f2l", family: "f2l", labelKey: "study.path.f2l", descKey: "study.path.f2lDesc" },
  { id: "advanced", family: null, labelKey: "study.path.advanced", descKey: "study.path.advancedDesc" },
];

const casesByStep = new Map<StudyPathStepId, CfopCatalogCase[]>();

export function stepCases(id: StudyPathStepId): CfopCatalogCase[] {
  const cached = casesByStep.get(id);
  if (cached) return cached;
  const step = STUDY_PATH.find(item => item.id === id);
  const cases = step?.family ? CFOP_CATALOG.filter(item => item.family === step.family) : [];
  casesByStep.set(id, cases);
  return cases;
}

export type StudyPathProgress = {
  id: StudyPathStepId;
  mastered: number;
  total: number;
  /** Số case đã học đang đến hạn ôn lại. */
  due: number;
};

export function dueReviewCases(
  cases: CfopCatalogCase[],
  records: Record<string, CaseStudyRecord>,
  masteredKeys: Set<string>,
  now = Date.now(),
): CfopCatalogCase[] {
  // Case từng quên nhưng chưa tới hẹn vẫn là "case yếu", không tính là cần ôn: nếu tính thì ôn xong số không giảm.
  return dueAndWeakCases(cases, records, masteredKeys, now).filter(item => {
    const key = caseStudyKey(item);
    const record = records[key];
    return masteredKeys.has(key) && (!record || record.dueAt <= now || record.lastGrade === "again");
  });
}

export function pathProgress(
  masteredKeys: Set<string>,
  records: Record<string, CaseStudyRecord> = {},
  now = Date.now(),
): StudyPathProgress[] {
  return STUDY_PATH.map(step => {
    if (!step.family) return { id: step.id, mastered: 0, total: 0, due: 0 };
    const cases = stepCases(step.id);
    const mastered = cases.filter(item => masteredKeys.has(caseStudyKey(item))).length;
    return {
      id: step.id,
      mastered,
      total: cases.length,
      due: dueReviewCases(cases, records, masteredKeys, now).length,
    };
  });
}

/**
 * Bước nên luyện lúc mở trang: bước đầu tiên có case đến hạn ôn (ôn trước khi học thêm),
 * không có thì bước đầu tiên chưa học xong, hết cả ba bước cơ bản thì bước nâng cao.
 */
export function startStepId(progress: StudyPathProgress[]): StudyPathStepId {
  const basic = progress.filter(item => item.id !== "advanced");
  return (
    basic.find(item => item.due > 0)?.id ??
    basic.find(item => item.mastered < item.total)?.id ??
    "advanced"
  );
}

export type TodayPlan = {
  due: number;
  fresh: number;
  /** Số ngày quá hạn lâu nhất của case cần ôn (0 nếu chưa quá một ngày). */
  overdueDays: number;
};

export function todayPlan(
  cases: CfopCatalogCase[],
  records: Record<string, CaseStudyRecord>,
  masteredKeys: Set<string>,
  now = Date.now(),
): TodayPlan {
  const due = dueReviewCases(cases, records, masteredKeys, now);
  const unlearned = cases.filter(item => !masteredKeys.has(caseStudyKey(item))).length;
  const overdueDays = due.reduce((max, item) => {
    const record = records[caseStudyKey(item)];
    if (!record || record.dueAt <= 0) return max;
    return Math.max(max, Math.floor((now - record.dueAt) / 86_400_000));
  }, 0);
  return { due: due.length, fresh: Math.min(NEW_CASES_PER_DAY, unlearned), overdueDays };
}
