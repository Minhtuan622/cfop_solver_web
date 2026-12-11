import { useMemo, useState } from "react";
import { CubeNet } from "@/components/common/CubeNet";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
import {
  PATTERN_DIFFICULTIES,
  patternDifficulty,
  patternMoveCount,
  patternState,
  PLAY_PATTERNS,
  type PatternDifficulty,
  type PlayPattern,
} from "../lib/patterns";
import { PlayPatternDetail } from "./PlayPatternDetail";

type Filter = "all" | PatternDifficulty;

export function PlayPatternsPanel({
  selectedId,
  onSelect,
  onPractice,
  stageHeight,
}: {
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onPractice: (pattern: PlayPattern) => void;
  stageHeight: number;
}) {
  const { t, language } = useLanguage();
  const [filter, setFilter] = useState<Filter>("all");
  const rows = useMemo(
    () =>
      PLAY_PATTERNS.map(pattern => {
        const moves = patternMoveCount(pattern);
        return { pattern, moves, difficulty: patternDifficulty(moves) };
      }).filter(row => filter === "all" || row.difficulty === filter),
    [filter],
  );
  const selected = PLAY_PATTERNS.find(pattern => pattern.id === selectedId) ?? null;

  return (
    <div className="mt-3">
      <div role="group" aria-label={t("play.patternFilter")} className="flex flex-wrap gap-2">
        {(["all", ...PATTERN_DIFFICULTIES] as const).map(value => (
          <button
            key={value}
            type="button"
            aria-pressed={filter === value}
            onClick={() => setFilter(value)}
            className={cn(
              "rounded-full px-3.5 py-1.5 text-sm font-semibold transition focus-visible:ring-4 focus-visible:ring-primary/20",
              filter === value ? "bg-ink text-canvas" : "bg-surface-2 text-muted hover:text-ink",
            )}
          >
            {t(`play.patternLevel.${value}`)}
          </button>
        ))}
      </div>

      {selected ? (
        <div className="mt-3">
          <PlayPatternDetail pattern={selected} stageHeight={stageHeight} onPractice={onPractice} />
          <button
            type="button"
            className="mt-2 text-sm font-semibold text-primary hover:underline"
            onClick={() => onSelect(null)}
          >
            {t("play.patternBack")}
          </button>
        </div>
      ) : null}

      <ul
        aria-label={t("play.patternList")}
        className="m-0 mt-3 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-3 lg:grid-cols-4"
      >
        {rows.map(({ pattern, moves, difficulty }) => {
          const name = language === "vi" ? pattern.nameVi : pattern.nameEn;
          const active = pattern.id === selectedId;
          return (
            <li key={pattern.id}>
              <button
                type="button"
                aria-pressed={active}
                onClick={() => onSelect(pattern.id)}
                className={cn(
                  "flex h-full w-full flex-col items-center gap-2 rounded-panel p-3 text-center transition focus-visible:ring-4 focus-visible:ring-primary/20",
                  active ? "bg-primary-soft" : "bg-surface-2 hover:bg-surface-3",
                )}
              >
                <span className="w-full max-w-[7.5rem]" aria-hidden="true">
                  <CubeNet state={patternState(pattern)} compact />
                </span>
                <span className="text-sm font-bold text-ink">{name}</span>
                <span className="text-xs font-semibold text-muted">
                  {t("play.patternMoves", { count: moves })} · {t(`play.patternLevel.${difficulty}`)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
