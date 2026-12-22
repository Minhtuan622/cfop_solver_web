import { useCallback, useEffect, useRef } from "react";
import { toast } from "sonner";
import { recordReviewDay } from "./reviewStreak";
import { spacedRepetitionInterval } from "@/lib/spacedRepetition";
import type { CaseStudyGrade, CaseStudyRecord, CaseStudyState } from "@/lib/caseStudy";

/** Thứ tự nút chấm, cũng là phím số 1 đến 4. */
export const GRADE_ORDER: readonly CaseStudyGrade[] = ["again", "hard", "good", "easy"];

export function nextIntervalLabel(
  t: (key: string, values?: Record<string, string | number>) => string,
  priorIntervalDays: number,
  grade: CaseStudyGrade
): string {
  const days = spacedRepetitionInterval(priorIntervalDays, grade);
  if (days === 0) return t("study.next.now");
  return days === 1 ? t("study.next.tomorrow") : t("study.next.days", { days });
}

/** Trả lịch ôn của một case về như trước khi chấm. */
export function restoreGrade<Family extends string>(
  state: CaseStudyState<Family>,
  key: string,
  previous: CaseStudyRecord<Family> | undefined
): CaseStudyState<Family> {
  const records = { ...state.records };
  if (previous) records[key] = previous;
  else delete records[key];
  return { ...state, records };
}

const TOAST_ID = "study-grade";

/** Toast "đã chấm" kèm nút Hoàn tác; tự đóng khi rời bộ đang ôn để không hoàn tác nhầm chỗ. */
export function useGradeUndoToast(scope?: unknown) {
  const shown = useRef(false);
  useEffect(
    () => () => {
      if (shown.current) toast.dismiss(TOAST_ID);
      shown.current = false;
    },
    [scope]
  );
  return useCallback((message: string, undoLabel: string, undo: () => void) => {
    shown.current = true;
    // Mọi đường chấm điểm đều hiện toast này, nên ngày ôn được ghi ở đây.
    const forgetDay = recordReviewDay();
    const onClick = () => {
      forgetDay();
      undo();
    };
    toast(message, { id: TOAST_ID, duration: 4000, action: { label: undoLabel, onClick } });
  }, []);
}

export type StudyShortcutOptions = {
  canGrade: boolean;
  onGrade: (grade: CaseStudyGrade) => void;
  onToggleAlgorithm: () => void;
  onChooseNext: () => void;
};

/** Phím tắt khi ôn case: 1–4 chấm, H xem công thức, N đổi case. Trả về hàm nhận trạng thái của timer. */
export function useStudyShortcuts(options: StudyShortcutOptions) {
  const latest = useRef(options);
  latest.current = options;
  const running = useRef(false);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || running.current) return;
      const target = event.target as HTMLElement | null;
      if (target?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target?.tagName ?? "")) return;
      if (document.querySelector('[role="dialog"]')) return;
      const { canGrade, onGrade, onToggleAlgorithm, onChooseNext } = latest.current;
      const digit = /^(?:Digit|Numpad)([1-4])$/.exec(event.code)?.[1];
      if (digit) {
        if (!canGrade) return;
        onGrade(GRADE_ORDER[Number(digit) - 1]!);
      } else if (event.code === "KeyH") onToggleAlgorithm();
      else if (event.code === "KeyN") onChooseNext();
      else return;
      event.preventDefault();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
  return useCallback((mode: "ready" | "inspection" | "running" | "completed") => {
    running.current = mode === "running" || mode === "inspection";
  }, []);
}
