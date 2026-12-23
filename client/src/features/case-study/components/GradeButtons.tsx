import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/Button";
import { useLanguage } from "@/contexts/LanguageContext";
import { scrollBehavior } from "@/lib/motion";
import type { CaseStudyGrade } from "@/lib/caseStudy";
import { GRADE_ORDER, nextIntervalLabel } from "../gradeSupport";

const LABELS: Record<CaseStudyGrade, string> = {
  again: "study.gradeAgain",
  hard: "study.gradeHard",
  good: "study.gradeGood",
  easy: "study.gradeEasy",
};

/** Vừa dừng timer thì cuộn vừa đủ để thấy nút chấm (chừa thanh điều hướng điện thoại). */
export function useRevealOnMount<T extends HTMLElement>(active: boolean) {
  const ref = useRef<T>(null);
  useEffect(() => {
    if (active) ref.current?.scrollIntoView?.({ block: "nearest", behavior: scrollBehavior() });
  }, [active]);
  return ref;
}

/** Số phím tắt, chỉ hiện trên thiết bị có chuột. */
export function KeyHint({ value }: { value: number | string }) {
  return (
    <kbd aria-hidden="true" className="mr-1.5 font-mono text-xs font-normal opacity-60 coarse:hidden">
      {value}
    </kbd>
  );
}

/** Bốn nút chấm mức nhớ, mỗi nút ghi rõ bao lâu nữa case này đến hạn lại. */
export function GradeButtons({ intervalDays, onGrade }: { intervalDays: number; onGrade: (grade: CaseStudyGrade) => void }) {
  const { t } = useLanguage();
  const ref = useRevealOnMount<HTMLDivElement>(true);
  return (
    <div ref={ref} className="grid scroll-mb-28 grid-cols-2 gap-2">
      {GRADE_ORDER.map((grade, index) => (
        <Button
          key={grade}
          type="button"
          size="md"
          variant={grade === "again" ? "ghost" : grade === "hard" ? "secondary" : "primary"}
          className="h-auto w-full flex-col !gap-0 py-2"
          onClick={() => onGrade(grade)}
        >
          <span>
            <KeyHint value={index + 1} />
            {t(LABELS[grade])}
          </span>
          <span className="text-xs font-normal opacity-80">{nextIntervalLabel(t, intervalDays, grade)}</span>
        </Button>
      ))}
    </div>
  );
}
