import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { useLanguage } from "@/contexts/LanguageContext";

const FACE_MOVES = ["U", "D", "L", "R", "F", "B"] as const;
const OTHER_MOVES = ["M", "E", "S", "x", "y", "z", "u", "d", "l", "r", "f", "b"] as const;
const MODIFIERS = [
  { id: "", labelKey: "video.modNormal" },
  { id: "'", labelKey: "video.modPrime" },
  { id: "2", labelKey: "video.modDouble" },
] as const;

/** Bàn phím bấm nước xoay cho điện thoại; mỗi lần bấm gọi `onMove` với nước đã có dấu ' hoặc 2. */
export function MovePad({ onMove, disabled = false }: { onMove: (move: string) => void; disabled?: boolean }) {
  const { t } = useLanguage();
  const [modifier, setModifier] = useState<string>("");
  return (
    <div role="group" aria-label={t("video.pad")} className="space-y-2">
      <div role="radiogroup" aria-label={t("video.modifier")} className="flex flex-wrap gap-1">
        {MODIFIERS.map(item => (
          <Button
            key={item.id || "normal"}
            type="button"
            size="xs"
            className="min-h-11 min-w-11"
            role="radio"
            aria-checked={modifier === item.id}
            variant={modifier === item.id ? "selected" : "soft"}
            onClick={() => setModifier(item.id)}
          >
            {t(item.labelKey)}
          </Button>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-1 sm:grid-cols-6">
        {FACE_MOVES.map(face => (
          <Button key={face} type="button" size="sm" variant="secondary" className="min-h-11 min-w-11" disabled={disabled} onClick={() => onMove(face + modifier)}>
            {face}
            {modifier}
          </Button>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-1 sm:grid-cols-6">
        {OTHER_MOVES.map(move => (
          <Button key={move} type="button" size="xs" variant="soft" className="min-h-11 min-w-11" disabled={disabled} onClick={() => onMove(move + modifier)}>
            {move}
            {modifier}
          </Button>
        ))}
      </div>
    </div>
  );
}
