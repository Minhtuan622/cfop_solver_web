import { useLanguage } from "@/contexts/LanguageContext";
import { LoadingNote } from "@/components/ui/StudioFeedback";
import { Suspense, lazy } from "react";
import { wcaLettersToStudio } from "@/lib/scrambleOrientation";

const CubeGuide3D = lazy(() =>
  import("@/features/puzzle-3d/components/CubeGuide3D").then(module => ({
    default: module.CubeGuide3D,
  }))
);

export function Cube3DGuide({
  state,
  previousState,
  move,
  dimension = 3,
  transition = "idle",
  phaseLabel,
  initialOrbit = 0.55,
  initialPitch = 0.3,
  surface = "dark",
  stageHeight,
  turnDurationMs = 340,
  orbitKeys = false,
  fitStage = false,
  bare = false,
  whiteTop = false,
  onTurn,
}: {
  state: string;
  previousState?: string;
  move?: string;
  step: number;
  dimension?: 2 | 3 | 4;
  transition?: "idle" | "move" | "seek" | "phase" | "reset";
  transitionDirection?: "forward" | "backward";
  transitionId?: number;
  phaseLabel?: string;
  turnDurationMs?: number;
  orbitKeys?: boolean;
  initialOrbit?: number;
  initialPitch?: number;
  surface?: "dark" | "light";
  stageHeight?: number;
  fitStage?: boolean;
  /** Không vẽ khung riêng: trang đã có thẻ bọc ngoài. */
  bare?: boolean;
  /** Khối dựng từ nước viết theo cách cầm scramble: vẽ U trắng, F xanh. */
  whiteTop?: boolean;
  /** Cho kéo miếng dán để xoay tầng. */
  onTurn?: (move: string) => void;
}) {
  const { t } = useLanguage();
  return (
    <div
      className={`w-full overflow-hidden rounded-card ${
        bare ? "" : surface === "light" ? "bg-surface" : "bg-surface bg-ink"
      }`}
    >
      <div className={bare ? "" : "p-5 sm:p-6 px-4"}>
        <div className="relative">
          <Suspense
            fallback={
              <div className={`grid place-items-center rounded-card bg-surface-2 ${fitStage ? "" : "min-h-84"}`} style={fitStage ? { minHeight: stageHeight } : undefined}>
                <LoadingNote>{t("common.loadingModel", { model: "3D" })}</LoadingNote>
              </div>
            }
          >
            <CubeGuide3D
              state={whiteTop ? wcaLettersToStudio(state) : state}
              previousState={whiteTop && previousState ? wcaLettersToStudio(previousState) : previousState}
              move={move}
              transition={transition}
              turnDurationMs={turnDurationMs}
              dimension={dimension}
              surface={surface}
              initialYaw={initialOrbit || 0.55}
              initialPitch={initialPitch || 0.3}
              orbitKeys={orbitKeys}
              stageHeight={stageHeight}
              fitStage={fitStage}
              onTurn={onTurn}
            />
          </Suspense>
          {transition === "phase" && phaseLabel ? (
            <div
              aria-live="polite"
              className="pointer-events-none absolute left-1/2 top-4 -translate-x-1/2 rounded-full bg-primary/90 px-4 py-1 text-xs font-semibold text-on-primary"
            >
              {phaseLabel}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
