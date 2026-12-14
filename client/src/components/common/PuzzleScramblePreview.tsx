import { lazy, Suspense, useMemo } from "react";
import { readSolverSettings } from "@/lib/appSettings";
import { previewSetupAlg } from "@/lib/scrambleOrientation";
import type { CrossColor } from "@/lib/solverRuntime";
import { timerPreviewPuzzleId, type TimerEventId } from "@/lib/timerEvents";

const CFOP_FLIP_EVENTS = new Set<TimerEventId>(["333", "333oh", "333fm"]);

export function scramblePreviewSetup(
  eventId: TimerEventId,
  scramble: string,
  crossColor: CrossColor,
  wcaFrame = false
) {
  return CFOP_FLIP_EVENTS.has(eventId) && !wcaFrame
    ? { setup: previewSetupAlg(scramble, crossColor), nativeColors: false }
    : { setup: scramble, nativeColors: true };
}

const Puzzle3DCanvas = lazy(async () => ({
  default: (await import("@/features/puzzle-3d/components/Puzzle3DCanvas"))
    .Puzzle3DCanvas,
}));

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
}) {
  const config = useMemo(
    () => puzzleScramblePreviewConfig(eventId, scramble),
    [eventId, scramble]
  );
  const preview = useMemo(
    () =>
      scramblePreviewSetup(eventId, scramble, readSolverSettings().crossColor, wcaFrame),
    [eventId, scramble, wcaFrame]
  );

  if (!config) return null;
  const modelLabel = config.puzzle === "clock" ? "2D" : "3D";
  return (
    <Suspense
      fallback={
        <div className="rounded-card bg-surface h-full">
          <div className="p-5 sm:p-6 flex items-center justify-center text-sm text-muted">
            {language === "vi"
              ? `Đang tải mô hình ${modelLabel}…`
              : `Loading ${modelLabel} model…`}
          </div>
        </div>
      }
    >
      <Puzzle3DCanvas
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
    </Suspense>
  );
}
