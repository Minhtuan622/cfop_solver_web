import { useMemo } from "react";
import { Link } from "wouter";
import { buttonClass, Button } from "@/components/ui/Button";
import { Check } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { GLOSSARY, type LearnLesson } from "../lib/curriculum";
import { LessonDemo, type DemoItem } from "./LessonDemo";
import { NotationExplorer } from "./NotationExplorer";
import { NotationQuiz } from "./NotationQuiz";

/** Nội dung một bài: các bước, khối 3D (nếu có), liên kết thực hành và nút đánh dấu. */
export function LessonBody({
  lesson,
  done,
  quizBest,
  onToggle,
  onQuizFinish,
}: {
  lesson: LearnLesson;
  done: boolean;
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
        <dl className="m-0 grid gap-x-6 gap-y-3 sm:grid-cols-2">
          {GLOSSARY.map(term => (
            <div key={term}>
              <dt className="font-semibold text-ink">{t(`learn.term.${term}.name`)}</dt>
              <dd className="m-0 text-sm text-muted">{t(`learn.term.${term}.desc`)}</dd>
            </div>
          ))}
        </dl>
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

      <div className="flex flex-wrap items-center gap-3">
        {/* Chỉ giữ nút mở đúng nội dung của bài (khối mẫu, nhánh ôn riêng); trang chung thì mở từ thanh điều hướng. */}
        {lesson.action && opensLessonContent(lesson.action.href) ? (
          <Link href={lesson.action.href} className={buttonClass("primary", "md")}>
            {t(lesson.action.labelKey)}
          </Link>
        ) : null}
        <Button type="button" variant="secondary" onClick={onToggle} aria-pressed={done}>
          {done ? <Check aria-hidden="true" /> : null}
          {done ? t("learn.path.markUndone") : t("learn.path.markDone")}
        </Button>
      </div>
    </div>
  );
}

/** Link có tham số (vd `/learn/solve?k=…&s=…`) mở nội dung riêng của bài; link trơn chỉ là lối tắt sang một trang. */
export function opensLessonContent(href: string) {
  return href.includes("?");
}
