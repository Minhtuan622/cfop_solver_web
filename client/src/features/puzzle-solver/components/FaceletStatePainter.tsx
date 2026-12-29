import { useUndoRedoKeys } from "../lib/useUndoRedoKeys";
import { useEffect, useMemo, useState } from "react";
import { RoundButton } from "@/components/ui/DesignSystem";
import { Redo2, RotateCcw, Undo2 } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { SOLVED_STATE } from "@/components/common/CubeNet";
import { whiteTopView } from "@/lib/scrambleOrientation";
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

  // Đọc lại hoàn tác/làm lại cho trình đọc màn hình; đếm để hai lần liền nhau vẫn được đọc.
  const [notice, setNotice] = useState({ key: "", count: 0 });
  const announce = (key: string) => setNotice(last => ({ key, count: last.count + 1 }));
  const undo = () => {
    announce("otherPuzzles.state.undone");
    onUndo();
  };
  const redo = () => {
    announce("otherPuzzles.state.redone");
    onRedo();
  };
  useUndoRedoKeys({ canUndo, canRedo, disabled, onUndo: undo, onRedo: redo });

  // Vẽ và tô theo cách cầm U trắng F xanh; giá trị lưu vẫn ở khung studio của bộ giải.
  const shown = useMemo(
    () => whiteTopView(value.length === 54 ? value : SOLVED_STATE),
    [value]
  );
  const painting = useMemo(
    () => (model ? faceletsToPainting(model, shown) : {}),
    [model, shown]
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
        onChange={next =>
          onChange(whiteTopView(paintingToFacelets(model, next, shown)))
        }
        brush={brush}
        hideHint
        notice={notice.key ? t(notice.key) + (notice.count % 2 ? "\u00a0" : "") : ""}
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
              onClick={undo}
            />
            <RoundButton
              size="sm"
              label={t("otherPuzzles.state.redo")}
              icon={<Redo2 />}
              disabled={!canRedo || disabled}
              onClick={redo}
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
