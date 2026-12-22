import { useEffect, useMemo, useState } from "react";
import { RoundButton } from "@/components/ui/DesignSystem";
import { Redo2, RotateCcw, Undo2 } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { faceletsToPainting, paintingToFacelets } from "../lib/faceletMap";
import type { StateModel } from "../lib/puzzleState";
import { loadStateModel, solvedStatePainting } from "../lib/stateSolve";
import { PuzzleStatePainter } from "./PuzzleStatePainter";

export function FaceletStatePainter({
  value,
  onChange,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  disabled = false,
  compact = false,
}: {
  value: string;
  onChange: (state: string) => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  disabled?: boolean;
  /** Điện thoại: một hàng chip màu, bỏ dòng gợi ý. */
  compact?: boolean;
}) {
  const { t } = useLanguage();
  const [model, setModel] = useState<StateModel | null>(null);
  const [brush, setBrush] = useState("U");

  useEffect(() => {
    let cancelled = false;
    void loadStateModel("3x3x3").then(loaded => {
      if (!cancelled) setModel(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, []);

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
        onUndo();
      } else if ((key === "y" || (key === "z" && event.shiftKey)) && canRedo) {
        event.preventDefault();
        onRedo();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [canUndo, canRedo, disabled, onUndo, onRedo]);

  const painting = useMemo(
    () => (model ? faceletsToPainting(model, value) : {}),
    [model, value]
  );

  const reset = () => {
    if (model)
      void solvedStatePainting("3x3x3").then(solved =>
        onChange(paintingToFacelets(model, solved, value))
      );
  };

  if (!model)
    return <p className="mb-0 text-sm text-muted">{t("common.loading")}</p>;

  return (
    <div>
      <PuzzleStatePainter
        kpuzzleId="3x3x3"
        model={model}
        painting={painting}
        onChange={next => onChange(paintingToFacelets(model, next, value))}
        brush={brush}
        onBrushChange={setBrush}
        onReset={reset}
        lockedOrbits={["CENTERS"]}
        disabled={disabled}
        compact={compact}
        corner={
          <>
            <RoundButton
              size="sm"
              label={t("otherPuzzles.state.undo")}
              icon={<Undo2 />}
              disabled={!canUndo || disabled}
              onClick={onUndo}
            />
            <RoundButton
              size="sm"
              label={t("otherPuzzles.state.redo")}
              icon={<Redo2 />}
              disabled={!canRedo || disabled}
              onClick={onRedo}
            />
            {/* Điện thoại ở luồng từng bước có "Về khối đã giải" trong menu. */}
            {compact ? null : (
              <RoundButton
                size="sm"
                label={t("otherPuzzles.state.reset")}
                icon={<RotateCcw />}
                disabled={disabled}
                onClick={reset}
              />
            )}
          </>
        }
      />
    </div>
  );
}
