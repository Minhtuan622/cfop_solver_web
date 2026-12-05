import { CUBE_COLORS } from "@/features/puzzle-3d/lib/cubeColors";
import { useEffect } from "react";
import { Button } from "@/components/ui/Button";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";
import { nxnSolvedState } from "@/lib/nxnCube";
import { FOUR_FACES, cubeColorCountsMatch } from "../lib/fourByFourState";

const GAP = 4;
// Vị trí (cột, hàng) của từng mặt trên lưới chữ thập: U ở trên, L F R B ở giữa, D ở dưới.
const FACE_GRID: Record<string, [number, number]> = {
  U: [1, 0],
  L: [0, 1],
  F: [1, 1],
  R: [2, 1],
  B: [3, 1],
  D: [1, 2],
};

export function FourByFourStatePainter({
  value,
  onChange,
  brush,
  onBrushChange,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  disabled = false,
  size = 4,
}: {
  size?: 4 | 5 | 6 | 7;
  value: string;
  onChange: (state: string) => void;
  brush: string;
  onBrushChange: (face: string) => void;
  canUndo?: boolean;
  canRedo?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
  disabled?: boolean;
}) {
  const { t } = useLanguage();
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || disabled) return;
      const target = event.target;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement
      )
        return;
      const key = event.key.toLowerCase();
      if (key === "z" && !event.shiftKey && canUndo) {
        event.preventDefault();
        onUndo?.();
      } else if ((key === "y" || (key === "z" && event.shiftKey)) && canRedo) {
        event.preventDefault();
        onRedo?.();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [canUndo, canRedo, disabled, onUndo, onRedo]);
  const cell = size === 4 ? 22 : size === 5 ? 18 : size === 6 ? 15 : 13;
  const faceSize = cell * size;
  const width = faceSize * 4 + GAP * 3;
  const height = faceSize * 3 + GAP * 2;
  const perFace = size * size;
  const counted = cubeColorCountsMatch(size, value);
  const paint = (index: number) => {
    if (disabled || value[index] === brush) return;
    onChange(value.slice(0, index) + brush + value.slice(index + 1));
  };

  return (
    <div>
      <div role="group" aria-label={t("otherPuzzles.state.palette")} className="mb-3 flex flex-wrap items-center gap-2">
        {FOUR_FACES.map(face => (
          <button
            key={face}
            type="button"
            aria-pressed={brush === face}
            aria-label={t("otherPuzzles.state.color", { face })}
            disabled={disabled}
            onClick={() => onBrushChange(face)}
            className={cn(
              "size-9 rounded-full transition focus-visible:ring-4 focus-visible:ring-primary/20",
              brush === face ? "ring-4 ring-primary/60" : "ring-2 ring-line"
            )}
            style={{ background: CUBE_COLORS[face] }}
          />
        ))}
        <Button variant="soft" size="sm" disabled={disabled} onClick={() => onChange(nxnSolvedState(size))}>
          {t("otherPuzzles.state.reset")}
        </Button>
        <Button variant="soft" size="sm" disabled={!canUndo || disabled} onClick={onUndo}>
          {t("otherPuzzles.state.undo")}
        </Button>
        <Button variant="soft" size="sm" disabled={!canRedo || disabled} onClick={onRedo}>
          {t("otherPuzzles.state.redo")}
        </Button>
      </div>
      <svg
        viewBox={`-4 -4 ${width + 8} ${height + 8}`}
        role="group"
        aria-label={t("otherPuzzles.state.net")}
        className="mx-auto block max-h-96 w-full touch-none rounded-panel bg-surface-2"
      >
        {FOUR_FACES.map((face, faceIndex) => {
          const [col, row] = FACE_GRID[face]!;
          const x0 = col * (faceSize + GAP);
          const y0 = row * (faceSize + GAP);
          return Array.from({ length: perFace }, (_, cellIndex) => {
            const index = faceIndex * perFace + cellIndex;
            return (
              <rect
                key={index}
                data-sticker={index}
                x={x0 + (cellIndex % size) * cell}
                y={y0 + Math.floor(cellIndex / size) * cell}
                width={cell}
                height={cell}
                rx={3}
                fill={CUBE_COLORS[value[index]!] ?? "#888"}
                strokeWidth={1.5}
                className={cn("stroke-canvas", !disabled && "cursor-pointer")}
                onPointerDown={() => paint(index)}
                onPointerEnter={event => {
                  if (event.buttons === 1) paint(index);
                }}
              />
            );
          });
        })}
      </svg>
      <p role="status" className={cn("mt-3 mb-0 text-sm", counted ? "text-muted" : "text-danger")}>
        {counted ? t("otherPuzzles.state.hint") : t("otherPuzzles.state.counts")}
      </p>
    </div>
  );
}
