import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
import type { PlayPuzzle } from "../lib/playPuzzles";

const FACE_ROWS = [
  ["U", "R", "F", "D", "L", "B"],
  ["U'", "R'", "F'", "D'", "L'", "B'"],
];
const ROTATIONS = ["x", "x'", "y", "y'", "z", "z'"];
// 4×4: nước rộng (hai lớp ngoài) và lớp trong thứ hai.
const WIDE_ROWS = [
  ["Uw", "Rw", "Fw", "Dw", "Lw", "Bw"],
  ["Uw'", "Rw'", "Fw'", "Dw'", "Lw'", "Bw'"],
];
const INNER_ROWS = [
  ["2U", "2R", "2F", "2D", "2L", "2B"],
  ["2U'", "2R'", "2F'", "2D'", "2L'", "2B'"],
];

export function PlayMovePad({
  onMove,
  disabled = false,
  puzzle = "333",
}: {
  onMove: (move: string, rotation: boolean) => void;
  disabled?: boolean;
  puzzle?: PlayPuzzle;
}) {
  const { t } = useLanguage();
  const button = (move: string, rotation: boolean) => (
    <button
      key={move}
      type="button"
      disabled={disabled}
      onPointerDown={event => event.preventDefault()}
      onClick={() => onMove(move, rotation)}
      aria-label={t("play.padMove", { move })}
      className={cn(
        "h-11 pad:h-12 rounded-xl font-mono text-sm font-semibold transition-colors focus-visible:ring-4 focus-visible:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-40",
        rotation
          ? "bg-surface-2 text-muted hover:bg-surface-3 hover:text-ink active:bg-surface-3"
          : "bg-surface-2 text-ink hover:bg-surface-3 active:bg-surface-3"
      )}
    >
      {move}
    </button>
  );
  return (
    // Khung hẹp hơn sáu nút 44px thì mỗi hàng chia thành hai nhóm ba, giữ nguyên thứ tự.
    <div className="@container">
      <div className="flex flex-col gap-2" role="group" aria-label={t("play.padLabel")}>
        {[...FACE_ROWS, ...(puzzle === "444" ? [...WIDE_ROWS, ...INNER_ROWS] : [])].map(row => (
          <div key={row[0]} className="grid grid-cols-3 gap-2 @min-[16.5rem]:grid-cols-6">
            {row.map(move => button(move, false))}
          </div>
        ))}
        <div className="grid grid-cols-3 gap-2 @min-[16.5rem]:grid-cols-6">
          {ROTATIONS.map(move => button(move, true))}
        </div>
      </div>
    </div>
  );
}
