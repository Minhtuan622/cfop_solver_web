import { PlaybackButtons } from "@/components/common/PlaybackButtons";
import {
  BoxIcon,
  Grid,
  Pause,
  Play,
  RotateCcw,
  SkipEnd,
  SkipStart,
} from "@/components/ui/Icon";
import {
  PillBar,
  PillGroup,
  RoundButton,
  Surface,
} from "@/components/ui/DesignSystem";
import { useLanguage } from "@/contexts/LanguageContext";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { SolutionPhaseBar, type PhaseSegment } from "./SolutionPhaseBar";

export type SolverSolutionPanelProps = {
  view: "2d" | "3d";
  onViewChange: (view: "2d" | "3d") => void;
  title: ReactNode;
  subtitle: ReactNode;
  eyebrow?: ReactNode;
  move: string | null;
  moveLabel: string;
  turnCount: number;
  hasResult: boolean;
  cursor: number;
  playing: boolean;
  playbackSpeed: number;
  onTogglePlay: () => void;
  onStep: (delta: number) => void;
  onReset: () => void;
  onSeek: (cursor: number) => void;
  onPlaybackSpeedChange: (speed: number) => void;
  footer?: ReactNode;
  phases?: readonly PhaseSegment[];
  hideViewSwitch?: boolean;
  /** Gợi ý khi chưa có lời giải, nếu nút giải mang tên khác "Tìm cách giải". */
  emptyHint?: string;
  hideStepButtons?: boolean;
  /** Compact, short landscape follow-along only; leave other solution panels unchanged. */
  compactLandscape?: boolean;
  children: ReactNode;
};

export function SolverSolutionPanel({
  view,
  onViewChange,
  title,
  subtitle,
  eyebrow,
  move,
  moveLabel,
  turnCount,
  hasResult,
  cursor,
  playing,
  playbackSpeed,
  onTogglePlay,
  onStep,
  onReset,
  onPlaybackSpeedChange,
  footer,
  phases,
  onSeek,
  hideViewSwitch = false,
  emptyHint,
  hideStepButtons = false,
  compactLandscape = false,
  children,
}: SolverSolutionPanelProps) {
  const { t } = useLanguage();

  return (
    <Surface className={cn("p-3 sm:p-4 lg:p-6", compactLandscape && "short:sm:p-2")}>
      <div className={cn(
        "relative rounded-panel px-3 pb-3 max-sm:px-0 max-sm:pb-0 max-sm:pt-2",
        hideViewSwitch ? "pt-0" : "pt-14",
        compactLandscape && "short:sm:px-0 short:sm:pb-0 short:sm:pt-0"
      )}>
        {hasResult ? (
          <div
            data-solver-stage-summary
            className={cn(
              "flex flex-wrap max-sm:hidden items-center gap-x-2 rounded-full bg-surface px-3.5 py-1.5 text-sm",
              // Follow has no view picker, so the summary owns a normal-flow
              // row. A multi-line title never overlays the cube preview.
              hideViewSwitch ? "min-w-0 break-words" : "absolute left-4 top-3 z-10 max-w-[calc(100%-13rem)]",
              compactLandscape && "short:sm:hidden"
            )}
            title={typeof subtitle === "string" ? subtitle : undefined}
          >
            {eyebrow ? (
              <span className="text-muted mr-2">{eyebrow}</span>
            ) : null}
            <strong>{title}</strong>
            {move ? (
              <span className="text-muted ml-2">
                {moveLabel}: <strong className="text-ink">{move}</strong>
              </span>
            ) : null}
          </div>
        ) : null}
        {hideViewSwitch ? null : (
        <PillBar
          variant="soft"
          className="absolute right-4 top-3 z-10 bg-surface"
        >
          <PillGroup<"2d" | "3d">
            size="sm"
            label={t("home.viewLabel")}
            value={view}
            onChange={onViewChange}
            options={[
              {
                value: "3d",
                label: t("home.view3d"),
                icon: <BoxIcon aria-hidden="true" />,
              },
              {
                value: "2d",
                label: t("home.view2d"),
                icon: <Grid aria-hidden="true" />,
              },
            ]}
          />
        </PillBar>
        )}
        <div className={cn("pt-2", compactLandscape && "short:sm:pt-0")}>{children}</div>
      </div>

      {hasResult && phases && !hideStepButtons ? <SolutionPhaseBar phases={phases} cursor={cursor} onSeek={onSeek} /> : null}

      {hasResult ? (
        <div className={cn("mt-2 sm:mt-4", compactLandscape && "short:sm:mt-1")}>
          <PlaybackButtons
            labels={{
              restart: t("guide.reset"),
              previous: t("guide.previous"),
              play: t("guide.play"),
              pause: t("guide.pause"),
              next: t("guide.next"),
              speed: t("home.playbackSpeed"),
            }}
            playing={playing}
            atStart={cursor === 0}
            atEnd={cursor === turnCount}
            onRestart={onReset}
            onPrevious={() => onStep(-1)}
            onToggle={onTogglePlay}
            onNext={() => onStep(1)}
            speed={playbackSpeed}
            onSpeedChange={onPlaybackSpeedChange}
            hideSteps={hideStepButtons}
          />
        </div>
      ) : (
        <p className="text-center text-muted text-sm mt-4 mb-0">
          {emptyHint ?? t("home.solvePrompt")}
        </p>
      )}

      {footer ? <div className="mt-4">{footer}</div> : null}
    </Surface>
  );
}
