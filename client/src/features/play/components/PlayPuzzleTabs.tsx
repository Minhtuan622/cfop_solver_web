import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
import { PLAY_PUZZLES, playPuzzleLabel, type PlayPuzzle } from "../lib/playPuzzles";

export function PlayPuzzleTabs({
  puzzle,
  onChange,
  disabled = false,
}: {
  puzzle: PlayPuzzle;
  onChange: (puzzle: PlayPuzzle) => void;
  disabled?: boolean;
}) {
  const { t } = useLanguage();
  return (
    <div role="tablist" aria-label={t("play.puzzleLabel")} className="inline-flex rounded-full bg-surface-2 p-1">
      {PLAY_PUZZLES.map(id => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={puzzle === id}
          disabled={disabled}
          onClick={event => {
            onChange(id);
            event.currentTarget.blur();
          }}
          className={cn(
            "rounded-full px-4 py-1.5 text-sm font-semibold tabular-nums transition focus-visible:ring-4 focus-visible:ring-primary/20 disabled:cursor-not-allowed",
            puzzle === id ? "bg-primary text-on-primary" : "text-muted hover:text-ink disabled:opacity-50 disabled:hover:text-muted"
          )}
        >
          {playPuzzleLabel(id)}
        </button>
      ))}
    </div>
  );
}
