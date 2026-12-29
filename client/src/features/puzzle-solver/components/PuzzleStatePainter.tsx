import { CUBE_COLORS } from "@/features/puzzle-3d/lib/cubeColors";
import { Button } from "@/components/ui/Button";
import { useLanguage } from "@/contexts/LanguageContext";
import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { PaintPalette } from "./PaintPalette";
import { StickerNet } from "./StickerNet";
import {
  colorCountsMatch,
  type KPuzzleId,
  type Painting,
  type StateModel,
} from "../lib/puzzleState";

export function stateColor(kpuzzleId: KPuzzleId, face: string, fill: string) {
  return kpuzzleId === "2x2x2" || kpuzzleId === "3x3x3"
    ? (CUBE_COLORS[face] ?? fill)
    : fill;
}

export function PuzzleStatePainter({
  kpuzzleId,
  model,
  painting,
  onChange,
  brush,
  onBrushChange,
  onReset,
  lockedOrbits = [],
  disabled = false,
  compact = false,
  corner,
  hideHint = false,
  notice,
}: {
  kpuzzleId: KPuzzleId;
  model: StateModel;
  painting: Painting;
  onChange: (next: Painting) => void;
  brush: string;
  onBrushChange: (face: string) => void;
  onReset: () => void;
  lockedOrbits?: string[];
  disabled?: boolean;
  /** Điện thoại: một hàng chip màu, không nút "Về khối đã giải" (nằm trong menu) và bỏ dòng gợi ý. */
  compact?: boolean;
  /** Nút thao tác nằm ở góc trống của hình trải (bên phải mặt U); khi có thì thay nút "Về khối đã giải". */
  corner?: ReactNode;
  /** Trang đã tự hướng dẫn cách tô thì không nhắc lại; lỗi đếm màu vẫn hiện. */
  hideHint?: boolean;
  /** Câu trang muốn đọc cho trình đọc màn hình (hoàn tác, làm lại). */
  notice?: string;
}) {
  const { t } = useLanguage();
  const fills = new Map(model.faces.map(face => [face.name, face.fill]));
  const orbitOf = new Map(model.stickers.map(sticker => [sticker.id, sticker.orbit]));
  const [message, setMessage] = useState("");
  const [seenNotice, setSeenNotice] = useState(notice);
  if (notice !== seenNotice) {
    setSeenNotice(notice);
    setMessage(notice ?? "");
  }
  const paint = (id: string) => {
    if (disabled || lockedOrbits.includes(orbitOf.get(id) ?? "")) return;
    const next = { ...painting };
    for (const target of model.groups[id] ?? [id]) next[target] = brush;
    onChange(next);
  };
  const counted = colorCountsMatch(model, painting);

  return (
    <div>
      <PaintPalette
        faces={model.faces.map(face => ({ name: face.name, color: stateColor(kpuzzleId, face.name, face.fill) }))}
        brush={brush}
        onBrushChange={onBrushChange}
        disabled={disabled}
        spread={compact}
      />
      {compact || corner ? null : (
        <div className="mb-3 flex justify-end">
          <Button variant="soft" size="sm" onClick={onReset} disabled={disabled}>
            {t("otherPuzzles.state.reset")}
          </Button>
        </div>
      )}
      <StickerNet
        viewBox={model.viewBox}
        stickers={model.stickers.map(sticker => {
          const face = painting[sticker.id] ?? sticker.face;
          return {
            id: sticker.id,
            face: sticker.face,
            points: sticker.points,
            color: face,
            fill: stateColor(kpuzzleId, face, fills.get(face) ?? sticker.fill),
            locked: lockedOrbits.includes(sticker.orbit),
          };
        })}
        disabled={disabled}
        brush={brush}
        onPaint={paint}
        message={message}
        onAnnounce={setMessage}
        corner={corner}
        zoomInNet={kpuzzleId === "2x2x2" || kpuzzleId === "3x3x3"}
      />
      {((compact || hideHint) && counted) || (corner && !counted) ? null : (
        <p
          role="status"
          className={cn("mt-3 mb-0 text-sm", counted ? "text-muted" : "text-danger")}
        >
          {counted ? t("otherPuzzles.state.hint") : t("otherPuzzles.state.counts")}
        </p>
      )}
    </div>
  );
}
