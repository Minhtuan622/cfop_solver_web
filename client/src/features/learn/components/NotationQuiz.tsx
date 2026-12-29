import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
import { KeyHint } from "@/features/case-study/components/GradeButtons";
import { buildQuiz, type MoveSpec } from "../lib/notationQuiz";
import { QUIZ_LENGTH, QUIZ_PASS } from "../lib/progress";

/** Bài kiểm tra ký hiệu: 10 câu, chọn mô tả đúng cho từng nước. */
export function NotationQuiz({ best, onFinish }: { best: number; onFinish: (score: number) => void }) {
  const { t } = useLanguage();
  const [round, setRound] = useState(0);
  const [started, setStarted] = useState(false);
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [missed, setMissed] = useState<{ move: string; spec: MoveSpec }[]>([]);
  /** Khác null khi đang luyện lại riêng các câu sai; điểm luyện lại không tính vào kết quả. */
  const [retry, setRetry] = useState<MoveSpec[] | null>(null);
  const questions = useMemo(() => buildQuiz(Math.random, QUIZ_LENGTH, retry ?? undefined), [round, retry]);
  const finished = started && index >= questions.length;
  const question = questions[index];

  const describe = (spec: MoveSpec) =>
    t("learn.notation.turn", {
      face: t(`learn.notation.face.${spec.face}`),
      dir: t(`learn.notation.${spec.turn}`),
    });

  const restart = (only: MoveSpec[] | null = null) => {
    setRetry(only);
    setRound(value => value + 1);
    setIndex(0);
    setScore(0);
    setPicked(null);
    setMissed([]);
    setStarted(true);
  };

  const choose = (option: number) => {
    if (picked !== null || !question) return;
    setPicked(option);
    const correct = option === question.answer;
    const next = score + (correct ? 1 : 0);
    if (!correct) {
      const spec = question.options[question.answer]!;
      setMissed(list => (list.some(item => item.move === question.move) ? list : [...list, { move: question.move, spec }]));
    }
    // Trả lời sai thì dừng lâu hơn để kịp đọc câu giải thích.
    window.setTimeout(() => {
      setScore(next);
      setPicked(null);
      setIndex(value => value + 1);
      if (index + 1 >= questions.length && !retry) onFinish(next);
    }, correct ? 700 : 2200);
  };

  useEffect(() => {
    if (!started || finished) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const digit = /^(?:Digit|Numpad)([1-4])$/.exec(event.code)?.[1];
      if (!digit || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      const option = Number(digit) - 1;
      if (!question?.options[option]) return;
      event.preventDefault();
      choose(option);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  if (!started) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="primary" onClick={() => restart()}>
          {t("learn.quiz.start")}
        </Button>
        {best > 0 ? <span className="text-sm text-muted">{t("learn.quiz.best", { best, total: QUIZ_LENGTH })}</span> : null}
      </div>
    );
  }

  if (finished) {
    return (
      <div className="flex flex-col gap-3" role="status">
        <p className="m-0 text-lg font-semibold text-ink">{t("learn.quiz.result", { score, total: questions.length })}</p>
        <p className="m-0 text-sm text-muted">{retry ? "" : score >= QUIZ_PASS ? t("learn.quiz.passed") : t("learn.quiz.failed")}</p>
        {missed.length ? (
          <div>
            <p className="m-0 mb-1 text-sm font-semibold text-ink">{t("learn.quiz.missed")}</p>
            <ul className="m-0 flex list-none flex-col gap-1 p-0 text-sm">
              {missed.map(item => (
                <li key={item.move} className="flex items-center gap-3 rounded-field bg-surface-2 px-4 py-2">
                  <span className="w-8 shrink-0 font-mono font-semibold text-ink">{item.move}</span>
                  <span className="text-muted">{describe(item.spec)}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        <div className="flex flex-wrap gap-2">
          {missed.length ? (
            <Button type="button" variant="primary" onClick={() => restart(missed.map(item => item.spec))}>
              {t("learn.quiz.retryMissed")}
            </Button>
          ) : null}
          <Button type="button" variant="soft" onClick={() => restart()}>
            {t("learn.quiz.again")}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="m-0 text-lg font-semibold text-ink">
        {t("learn.quiz.question", { n: index + 1, total: questions.length, move: question!.move })}
      </p>
      <div className="grid gap-2 sm:grid-cols-2">
        {question!.options.map((option, optionIndex) => {
          const isAnswer = optionIndex === question!.answer;
          const state = picked === null ? "idle" : isAnswer ? "right" : optionIndex === picked ? "wrong" : "idle";
          return (
            <button
              key={`${option.face}-${option.turn}`}
              type="button"
              disabled={picked !== null}
              onClick={() => choose(optionIndex)}
              className={cn(
                "min-h-11 rounded-field px-4 py-2 text-left text-sm font-medium transition focus-visible:ring-4 focus-visible:ring-primary/20",
                state === "right" && "bg-success-soft text-success",
                state === "wrong" && "bg-danger-soft text-danger",
                state === "idle" && "bg-surface-2 text-ink hover:bg-surface-3"
              )}
            >
              <KeyHint value={optionIndex + 1} />
              {describe(option)}
            </button>
          );
        })}
      </div>
      {/* Đúng hay sai phải đọc được bằng chữ, không chỉ bằng màu xanh đỏ. */}
      <p aria-live="polite" className={cn("m-0 min-h-5 text-sm font-semibold", picked === question!.answer ? "text-success" : "text-danger")}>
        {picked === null
          ? ""
          : picked === question!.answer
            ? t("learn.quiz.right")
            : t("learn.quiz.wrong", { move: question!.move, answer: describe(question!.options[question!.answer]!) })}
      </p>
    </div>
  );
}
