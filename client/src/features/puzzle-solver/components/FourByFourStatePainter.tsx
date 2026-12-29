import { useUndoRedoKeys } from "../lib/useUndoRedoKeys";
import { CUBE_COLORS } from "@/features/puzzle-3d/lib/cubeColors";
import { Button } from "@/components/ui/Button";
import { useLanguage } from "@/contexts/LanguageContext";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { PaintPalette } from "./PaintPalette";
import { StickerNet } from "./StickerNet";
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
  useUndoRedoKeys({ canUndo, canRedo, disabled, onUndo, onRedo });
  const cell = size === 4 ? 22 : size === 5 ? 18 : size === 6 ? 15 : 13;
  const faceSize = cell * size;
  const width = faceSize * 4 + GAP * 3;
  const height = faceSize * 3 + GAP * 2;
  const perFace = size * size;
  const counted = cubeColorCountsMatch(size, value);
  const [message, setMessage] = useState("");
  const paint = (index: number) => {
    if (disabled || value[index] === brush) return;
    onChange(value.slice(0, index) + brush + value.slice(index + 1));
  };
  const stickers = FOUR_FACES.flatMap((face, faceIndex) => {
    const [col, row] = FACE_GRID[face]!;
    const x0 = col * (faceSize + GAP);
    const y0 = row * (faceSize + GAP);
    return Array.from({ length: perFace }, (_, cellIndex) => {
      const index = faceIndex * perFace + cellIndex;
      const x = x0 + (cellIndex % size) * cell;
      const y = y0 + Math.floor(cellIndex / size) * cell;
      return {
        id: String(index),
        face,
        points: `${x} ${y} ${x + cell} ${y} ${x + cell} ${y + cell} ${x} ${y + cell}`,
        color: value[index]!,
        fill: CUBE_COLORS[value[index]!] ?? "#888",
      };
    });
  });

  return (
    <div>
      <PaintPalette
        faces={FOUR_FACES.map(face => ({ name: face, color: CUBE_COLORS[face]! }))}
        brush={brush}
        onBrushChange={onBrushChange}
        disabled={disabled}
      />
      <div className="mb-3 flex flex-wrap items-center justify-center gap-2">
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
      <StickerNet
        viewBox={`-4 -4 ${width + 8} ${height + 8}`}
        stickers={stickers}
        disabled={disabled}
        drag
        brush={brush}
        onPaint={id => paint(Number(id))}
        message={message}
        onAnnounce={setMessage}
        zoomInNet
      />
      <p role="status" className={cn("mt-3 mb-0 text-sm", counted ? "text-muted" : "text-danger")}>
        {counted ? t("otherPuzzles.state.hint") : t("otherPuzzles.state.counts")}
      </p>
    </div>
  );
}
