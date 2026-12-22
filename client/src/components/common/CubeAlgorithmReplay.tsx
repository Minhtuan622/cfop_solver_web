import { useLanguage } from "@/contexts/LanguageContext";
import { LoadingNote } from "@/components/ui/StudioFeedback";
import { LazyPuzzle3DCanvas } from "./LazyPuzzle3DCanvas";
import type { TimerEventId } from "@/lib/timerEvents";
import type { PuzzleId } from "@/features/puzzle-3d/lib/puzzleIds";

export function CubeAlgorithmReplay({
  eventId,
  puzzle,
  scramble,
  algorithm,
  language,
  replayToken,
  tempoScale,
  model3d,
  nativeColors,
}: {
  eventId: TimerEventId;
  puzzle: PuzzleId;
  scramble: string;
  algorithm: string;
  language: "vi" | "en";
  replayToken?: number;
  tempoScale?: number;
  model3d?: boolean;
  nativeColors?: boolean;
}) {
  const { t } = useLanguage();
  return (
    <LazyPuzzle3DCanvas
      fallback={
        <div className="flex h-full w-full items-center justify-center">
          <LoadingNote>{t("common.loadingModel", { model: "3D" })}</LoadingNote>
        </div>
      }
      eventId={eventId}
      puzzle={puzzle}
      scramble={scramble}
      language={language}
      animationAlg={algorithm}
      animationRunId={replayToken}
      tempoScale={tempoScale}
      model3d={model3d}
      nativeColors={nativeColors}
    />
  );
}
