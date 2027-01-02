import { useLanguage } from "@/contexts/LanguageContext";
import { LoadingNote } from "@/components/ui/StudioFeedback";
import { useMemo } from "react";
import { LazyPuzzle3DCanvas } from "./LazyPuzzle3DCanvas";
import { readSolverSettings } from "@/lib/appSettings";
import { solutionSetupRotation } from "@/lib/scrambleOrientation";
import type { CrossColor } from "@/lib/solverRuntime";
import { timerPreviewPuzzleId, type TimerEventId } from "@/lib/timerEvents";

const CFOP_FLIP_EVENTS = new Set<TimerEventId>(["333", "333oh", "333fm"]);

export function scramblePreviewSetup(
  eventId: TimerEventId,
  scramble: string,
  crossColor: CrossColor,
  wcaFrame = false,
  solving = false
) {
  // Scramble luôn cầm U trắng, F xanh. Khi nhập hoặc chạy lời giải thì xoay màu cross xuống đáy.
  const rotation =
    solving && CFOP_FLIP_EVENTS.has(eventId) && !wcaFrame && scramble.trim()
      ? solutionSetupRotation(crossColor)
      : "";
  return {
    setup: rotation ? `${scramble} ${rotation}` : scramble,
    nativeColors: true,
  };
}

export function puzzleScramblePreviewConfig(
  eventId: TimerEventId,
  scramble: string
) {
  const puzzle = timerPreviewPuzzleId(eventId);
  return puzzle
    ? {
        puzzle,
        experimentalSetupAlg: scramble,
        alg: "",
        visualization: puzzle === "clock" ? ("2D" as const) : ("3D" as const),
        hintFacelets: "none" as const,
        controlPanel: "none" as const,
        backView: "none" as const,
        background: "none" as const,
      }
    : null;
}

export function previewNeedsExternal3DModule(eventId: TimerEventId) {
  return Boolean(timerPreviewPuzzleId(eventId));
}

export function PuzzleScramblePreview({
  eventId,
  scramble,
  language,
  animationAlg,
  animationRunId,
  focusFtoWhiteFace,
  focusFtoFace,
  setupAlg = "",
  tempoScale,
  wcaFrame = false,
  only3d = false,
  toggleSideOnPhone = false,
  solutionHold = false,
}: {
  /** Điện thoại: nút 3D/2D xếp dọc cạnh khung xem trước. */
  toggleSideOnPhone?: boolean;
  eventId: TimerEventId;
  scramble: string;
  language: "vi" | "en";
  animationAlg?: string;
  animationRunId?: number;
  focusFtoWhiteFace?: boolean;
  focusFtoFace?: "white" | "orange";
  /** Các nước đã áp dụng ngay (không hoạt ảnh) sau scramble, trước `animationAlg`. */
  setupAlg?: string;
  tempoScale?: number;
  /** Dựng đúng khung WCA (không lật khung theo màu cross) để chạy lời giải viết theo khung WCA, kể cả xoay inspection. */
  wcaFrame?: boolean;
  /** Bỏ nút chuyển 2D, luôn vẽ mô hình 3D. */
  only3d?: boolean;
  /** Khung nhập lời giải: xoay màu cross xuống đáy ngay cả khi chưa có nước nào. */
  solutionHold?: boolean;
}) {
  const { t } = useLanguage();
  const config = useMemo(
    () => puzzleScramblePreviewConfig(eventId, scramble),
    [eventId, scramble]
  );
  const solving = solutionHold || Boolean(setupAlg.trim() || animationAlg?.trim());
  const preview = useMemo(
    () =>
      scramblePreviewSetup(
        eventId,
        scramble,
        readSolverSettings().crossColor,
        wcaFrame,
        solving
      ),
    [eventId, scramble, wcaFrame, solving]
  );

  if (!config) return null;
  const modelLabel = config.puzzle === "clock" ? "2D" : "3D";
  return (
    <LazyPuzzle3DCanvas
      fallback={
        <div className="rounded-card bg-surface h-full">
          <div className="p-5 sm:p-6 flex items-center justify-center text-sm text-muted">
            <LoadingNote>{t("common.loadingModel", { model: modelLabel })}</LoadingNote>
          </div>
        </div>
      }
      eventId={eventId}
      puzzle={config.puzzle}
      scramble={setupAlg.trim() ? `${preview.setup} ${setupAlg.trim()}` : preview.setup}
      tempoScale={tempoScale}
      nativeColors={preview.nativeColors}
      language={language}
      animationAlg={animationAlg}
      animationRunId={animationRunId}
      only3d={only3d}
      toggleSideOnPhone={toggleSideOnPhone}
      focusFtoWhiteFace={focusFtoWhiteFace}
      focusFtoFace={focusFtoFace}
    />
  );
}
