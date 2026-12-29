import { useMemo } from "react";
import { Link } from "wouter";
import { buttonClass, Button } from "@/components/ui/Button";
import { Check, ChevronDown } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { GLOSSARY, type LearnLesson } from "../lib/curriculum";
import { LessonDemo, type DemoItem } from "./LessonDemo";
import { NotationExplorer } from "./NotationExplorer";
import { NotationQuiz } from "./NotationQuiz";

/** Nội dung một bài: các bước, khối 3D (nếu có), liên kết thực hành và nút đánh dấu. */
export function LessonBody({
  lesson,
  done,
  hasNext,
  quizBest,
  onToggle,
  onQuizFinish,
}: {
  lesson: LearnLesson;
  done: boolean;
  hasNext: boolean;
  quizBest: number;
  onToggle: () => void;
  onQuizFinish: (score: number) => void;
}) {
  const { t } = useLanguage();
  const demoItems = useMemo<DemoItem[]>(
    () =>
      (lesson.algs ?? []).map((alg, index) => ({
        key: `${alg.name}-${index}`,
        label: alg.name,
        alg: alg.alg,
        note: alg.noteKey ? t(alg.noteKey) : undefined,
      })),
    [lesson.algs, t]
  );
  const steps = Array.from({ length: lesson.steps }, (_, index) => t(`learn.${lesson.id}.step${index + 1}`));

  return (
    <div className="flex flex-col gap-4 pt-1">
      {lesson.kind === "glossary" ? (
        <div className="grid items-start gap-2 sm:grid-cols-2">
          {GLOSSARY.map(term => (
            <details key={term} className="group rounded-field bg-surface-2">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-field px-4 py-2 font-semibold text-ink focus-visible:ring-4 focus-visible:ring-primary/20 [&::-webkit-details-marker]:hidden">
                {t(`learn.term.${term}.name`)}
                <ChevronDown aria-hidden="true" className="shrink-0 text-base text-muted transition-transform group-open:rotate-180" />
              </summary>
              <p className="m-0 px-4 pb-3 text-sm text-muted">{t(`learn.term.${term}.desc`)}</p>
            </details>
          ))}
        </div>
      ) : steps.length === 1 ? (
        <p className="m-0 text-sm text-ink">{steps[0]}</p>
      ) : (
        <ol className="m-0 flex list-decimal flex-col gap-2 pl-5 text-sm text-ink">
          {steps.map((step, index) => (
            <li key={index}>{step}</li>
          ))}
        </ol>
      )}

      {lesson.kind === "notation" ? (
        <NotationExplorer mode={lesson.id === "s0-rotations" ? "rotations" : "faces"} />
      ) : null}
      {lesson.kind === "quiz" ? <NotationQuiz best={quizBest} onFinish={onQuizFinish} /> : null}
      {demoItems.length ? <LessonDemo items={demoItems} puzzle={lesson.demo ?? "333"} /> : null}
      {demoItems.length && lesson.kind !== "notation" && /^\d+$/.test(lesson.demo ?? "333") ? (
        <details className="group rounded-field bg-surface-2">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-field px-4 py-2 text-sm font-semibold text-ink focus-visible:ring-4 focus-visible:ring-primary/20 [&::-webkit-details-marker]:hidden">
            {t("learn.notation.sheet")}
            <ChevronDown aria-hidden="true" className="shrink-0 text-base text-muted transition-transform group-open:rotate-180" />
          </summary>
          <div className="flex flex-col gap-2 px-4 pb-3 text-sm text-muted">
            <p className="m-0">{t("learn.notation.sheetHint")}</p>
            <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-1">
              {(["U", "D", "R", "L", "F", "B"] as const).map(face => (
                <div key={face} className="flex gap-2">
                  <dt className="font-mono font-semibold text-ink">{face}</dt>
                  <dd className="m-0">{t(`learn.notation.face.${face}`)}</dd>
                </div>
              ))}
            </dl>
          </div>
        </details>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        {/* Chỉ giữ nút mở đúng nội dung của bài (khối mẫu, nhánh ôn riêng); trang chung thì mở từ thanh điều hướng. */}
        {lesson.action && opensLessonContent(lesson.action.href) ? (
          <Link href={lesson.action.href} className={buttonClass("primary", "md")}>
            {t(lesson.action.labelKey)}
          </Link>
        ) : null}
        <Button type="button" variant="soft" onClick={onToggle} aria-pressed={done}>
          {done ? <Check aria-hidden="true" /> : null}
          {done ? t("learn.path.markUndone") : t(hasNext ? "learn.path.markDoneNext" : "learn.path.markDone")}
        </Button>
      </div>
    </div>
  );
}

/** Link có tham số (vd `/learn/solve?k=…&s=…`) mở nội dung riêng của bài; link trơn chỉ là lối tắt sang một trang. */
export function opensLessonContent(href: string) {
  return href.includes("?");
}
