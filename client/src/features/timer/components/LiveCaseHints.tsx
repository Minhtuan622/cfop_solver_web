import { useEffect, useMemo, useRef, useState } from "react";
import { Check } from "@/components/ui/Icon";
import { Button } from "@/components/ui/Button";
import { useLanguage } from "@/contexts/LanguageContext";
import { readMoves } from "@/lib/liveSolution";
import { cn } from "@/lib/utils";
import { liveCaseProgress, type LiveCatalog } from "../lib/liveCases";

let catalogPromise: Promise<LiveCatalog> | null = null;

function loadCatalog() {
  catalogPromise ??= import("@/features/cfop/lib/cfopCatalog").then(({ CFOP_CATALOG }) => ({
    oll: CFOP_CATALOG.filter(item => item.family === "oll") as LiveCatalog["oll"],
    pll: CFOP_CATALOG.filter(item => item.family === "pll") as LiveCatalog["pll"],
  }));
  return catalogPromise;
}

function useCatalog() {
  const [catalog, setCatalog] = useState<LiveCatalog | null>(null);
  useEffect(() => {
    let cancelled = false;
    void loadCatalog().then(value => {
      if (!cancelled) setCatalog(value);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  return catalog;
}

function Step({ done, children }: { done: boolean; children: React.ReactNode }) {
  return (
    <li
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold",
        done ? "bg-success-soft text-success" : "bg-surface text-muted"
      )}
    >
      {done ? <Check aria-hidden="true" className="text-xs" /> : null}
      {children}
    </li>
  );
}

/**
 * Nhận diện CFOP khi đang nhập solution: cross, số cặp F2L, case OLL và PLL, kèm công thức
 * gợi ý để thêm bằng một chạm (tiết kiệm thời gian gõ từng nước).
 */
export function LiveCaseHints({
  startState,
  solution,
  onAppend,
  className,
}: {
  /** Khối sau scramble theo đúng thế cầm của lời giải. */
  startState: string;
  solution: string;
  onAppend: (moves: string) => void;
  className?: string;
}) {
  const { t } = useLanguage();
  const catalog = useCatalog();
  const moves = useMemo(() => readMoves(solution), [solution]);
  const progress = useMemo(() => liveCaseProgress(startState, moves, catalog), [startState, moves, catalog]);
  // Nhớ tên case đã nhận ra để vẫn hiện sau khi người dùng làm xong bước đó.
  const remembered = useRef<{ startState: string; oll: string | null; pll: string | null }>({ startState, oll: null, pll: null });
  if (!progress) return null;
  if (remembered.current.startState !== startState) remembered.current = { startState, oll: null, pll: null };
  if (progress.oll) remembered.current.oll = progress.oll.name;
  if (progress.pll) remembered.current.pll = progress.pll.name;

  const f2lDone = progress.cross && progress.pairs === 4;
  const ollText = progress.oll
    ? progress.oll.name
    : progress.oriented && f2lDone
      ? (remembered.current.oll ?? t("timer.live.skip"))
      : f2lDone
        ? t("timer.live.unknown")
        : null;
  const pllText = progress.pll
    ? progress.pll.name
    : progress.solved && f2lDone
      ? (remembered.current.pll ?? t("timer.live.skip"))
      : progress.oriented && f2lDone
        ? t("timer.live.unknown")
        : null;
  const hint = progress.solved
    ? t("timer.live.solved")
    : !progress.cross
      ? t("timer.live.waitCross")
      : !f2lDone
        ? t("timer.live.waitF2l")
        : null;

  return (
    <section className={cn("mt-4 rounded-panel bg-surface-2 p-3 sm:p-4", className)} aria-live="polite">
      <h3 className="m-0 text-xs font-semibold text-muted">
        {t("timer.live.title")}
      </h3>
      <ul className="m-0 mt-2 flex list-none flex-wrap gap-1.5 p-0">
        <Step done={progress.cross}>{t("timer.live.cross")}</Step>
        <Step done={f2lDone}>{t("timer.live.f2l", { n: progress.pairs })}</Step>
        <Step done={f2lDone && progress.oriented}>
          {t("timer.live.oll")}
          {ollText ? `: ${ollText}` : ""}
        </Step>
        <Step done={f2lDone && progress.solved}>
          {t("timer.live.pll")}
          {pllText ? `: ${pllText}` : ""}
        </Step>
      </ul>
      {hint ? <p className="m-0 mt-2 text-xs text-muted">{hint}</p> : null}
      {progress.suggestion ? (
        <div className="mt-3">
          <p className="m-0 text-xs font-semibold text-ink">
            {t("timer.live.suggest", { name: progress.suggestion.name })}
          </p>
          <p className="m-0 mt-1 break-words font-mono text-sm text-ink">{progress.suggestion.moves.join(" ")}</p>
          <p className="m-0 mt-1 text-xs text-muted">{t("timer.live.suggestHint")}</p>
          <Button
            className="mt-2"
            size="sm"
            variant="primary"
            type="button"
            onClick={() => onAppend(progress.suggestion!.moves.join(" "))}
          >
            {t("timer.live.append")}
          </Button>
        </div>
      ) : null}
    </section>
  );
}
