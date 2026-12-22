import { MenuSelect } from "@/components/ui/MenuSelect";
import { useLanguage } from "@/contexts/LanguageContext";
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
    <MenuSelect<PlayPuzzle>
      id="play-puzzle-menu"
      label={t("play.puzzleLabel")}
      value={puzzle}
      onChange={onChange}
      disabled={disabled}
      options={PLAY_PUZZLES.map(id => ({ value: id, label: playPuzzleLabel(id) }))}
    />
  );
}
