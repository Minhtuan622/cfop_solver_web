import type { ComponentProps } from "react";
import { Button } from "@/components/ui/Button";
import { Eye, EyeOff } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import type { CaseStudyGrade } from "@/lib/caseStudy";
import { formatTimerReadout } from "@/lib/solveHistory";
import { cn } from "@/lib/utils";
import { GradeButtons } from "./GradeButtons";

/** Những mảnh nhỏ mọi thẻ case đều dùng. Sửa ở đây thì Ôn tập và mọi bộ trong Thư viện đổi theo. */

export function CaseStatusBadge({ mastered, soft = false }: { mastered: boolean; soft?: boolean }) {
  const { t } = useLanguage();
  const tone = soft
    ? mastered ? "bg-success-soft text-success" : "bg-primary-soft text-primary"
    : mastered ? "bg-success text-on-success" : "bg-surface-3 text-ink";
  return (
    <span className={cn("inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold", tone)}>
      {mastered ? t("study.mastered") : t("study.learning")}
    </span>
  );
}

export function ShowAlgorithmButton({ shown, ...button }: { shown: boolean } & ComponentProps<typeof Button>) {
  const { t } = useLanguage();
  const Icon = shown ? EyeOff : Eye;
  return (
    <Button type="button" icon={<Icon className="text-base" />} {...button}>
      {shown ? t("study.hideAlgorithm") : t("study.showAlgorithm")}
    </Button>
  );
}

/** Thời gian vừa giải rồi tới bốn nút chấm, nằm dưới đồng hồ của thẻ case trong Thư viện. */
export function CaseResultGrades({ lastElapsed, intervalDays, onGrade }: {
  lastElapsed: number | null;
  intervalDays: number;
  onGrade: (grade: CaseStudyGrade) => void;
}) {
  const { t } = useLanguage();
  return (
    <>
      {/* Vùng đọc phải có sẵn từ trước thì trình đọc màn hình mới đọc khi chữ hiện ra. */}
      <p className={lastElapsed === null ? "sr-only" : "mb-2 text-sm text-muted"} aria-live="polite">
        {lastElapsed === null ? "" : `${t("study.result")} · ${formatTimerReadout(lastElapsed)}`}
      </p>
      {lastElapsed === null ? null : <GradeButtons intervalDays={intervalDays} onGrade={onGrade} />}
    </>
  );
}
