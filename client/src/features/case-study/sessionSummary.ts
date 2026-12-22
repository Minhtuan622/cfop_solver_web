import type { CaseStudyRecord } from "@/lib/caseStudy";

export type SessionSummary = { reviewed: number; remembered: number; averageMs: number };

/** Tổng kết các case đã chấm từ lúc bắt đầu buổi luyện; lượt đã hoàn tác không còn trong bản ghi. */
export function summarizeSession(records: Record<string, CaseStudyRecord>, since: number): SessionSummary | null {
  const reviewed = Object.values(records).filter(record => record.lastReviewedAt >= since);
  if (!reviewed.length) return null;
  return {
    reviewed: reviewed.length,
    remembered: reviewed.filter(record => record.lastGrade !== "again").length,
    averageMs: Math.round(reviewed.reduce((sum, record) => sum + record.lastMs, 0) / reviewed.length),
  };
}
