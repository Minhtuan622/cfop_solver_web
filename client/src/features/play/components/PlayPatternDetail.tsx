import { publicOrigin } from "@/lib/nativeApp";
import { copyText } from "@/lib/copyText";
import { MoveChip, moveStateAt } from "@/components/common/MoveChip";
import { PlaybackButtons } from "@/components/common/PlaybackButtons";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Cube3DGuide } from "@/components/common/Cube3DGuide";
import { buttonClass } from "@/components/ui/Button";
import { ClipboardCopy, Pause, Play, Share2, SkipEnd, SkipStart, ArrowLeft, ArrowRight, Puzzle } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { invertAlgorithm, SOLVED_FAST_STATE, traceFastMoves } from "@/lib/fastCube";
import { shareOrCopy } from "@/lib/share";
import { cn } from "@/lib/utils";
import { patternMoveCount, patternSharePath, type PlayPattern } from "../lib/patterns";

const BASE_STEP_MS = 800;

type Frame = { state: string; previousState: string; move: string | undefined; id: number };

export function PlayPatternDetail({
  pattern,
  stageHeight,
  fitStage = false,
  onPractice,
}: {
  pattern: PlayPattern;
  stageHeight: number;
  fitStage?: boolean;
  onPractice: (pattern: PlayPattern) => void;
}) {
  const { t, language } = useLanguage();
  const trace = useMemo(() => traceFastMoves(SOLVED_FAST_STATE, pattern.algorithm), [pattern.algorithm]);
  const tokens = useMemo(() => trace.map(item => item.move), [trace]);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const frameId = useRef(0);
  const [frame, setFrame] = useState<Frame>({ state: SOLVED_FAST_STATE, previousState: SOLVED_FAST_STATE, move: undefined, id: 0 });

  const stateAt = (index: number) => (index === 0 ? SOLVED_FAST_STATE : trace[index - 1].state);

  const goTo = (target: number) => {
    const next = Math.min(trace.length, Math.max(0, target));
    if (next === step) return;
    frameId.current += 1;
    const adjacent = Math.abs(next - step) === 1;
    if (adjacent) {
      const forward = next > step;
      const token = forward ? tokens[next - 1] : invertAlgorithm(tokens[step - 1]);
      setFrame({ state: stateAt(next), previousState: stateAt(step), move: token, id: frameId.current });
    } else {
      setFrame({ state: stateAt(next), previousState: stateAt(next), move: undefined, id: frameId.current });
    }
    setStep(next);
  };

  useEffect(() => {
    setStep(0);
    setPlaying(false);
    frameId.current += 1;
    setFrame({ state: SOLVED_FAST_STATE, previousState: SOLVED_FAST_STATE, move: undefined, id: frameId.current });
  }, [pattern.id]);

  const goRef = useRef(goTo);
  goRef.current = goTo;
  const stepRef = useRef(step);
  stepRef.current = step;
  useEffect(() => {
    if (!playing) return undefined;
    const timer = window.setInterval(() => {
      if (stepRef.current >= trace.length) {
        setPlaying(false);
        return;
      }
      goRef.current(stepRef.current + 1);
    }, BASE_STEP_MS / speed);
    return () => window.clearInterval(timer);
  }, [playing, speed, trace.length]);

  useEffect(() => {
    if (playing && step >= trace.length) setPlaying(false);
  }, [playing, step, trace.length]);

  const togglePlay = () => {
    if (playing) {
      setPlaying(false);
      return;
    }
    setPlaying(true);
  };

  const name = language === "vi" ? pattern.nameVi : pattern.nameEn;
  const copy = async () => {
    if (await copyText(pattern.algorithm)) toast.success(t("play.patternCopied"));
    else toast.error(t("play.patternCopyFailed"));
  };
  const share = async () => {
    const url = `${publicOrigin()}${patternSharePath(pattern.id)}`;
    const outcome = await shareOrCopy({ title: name, text: t("play.patternShareText", { name }), url });
    if (outcome === "copied") toast.success(t("play.patternLinkCopied"));
    else if (outcome === "failed") toast.error(t("play.patternCopyFailed"));
  };

  return (
    <section aria-label={name} className="rounded-panel bg-surface-2 p-3 sm:p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="m-0 text-lg font-bold text-ink">{name}</h2>
        <span className="text-xs font-semibold text-muted">{t("play.patternMoves", { count: patternMoveCount(pattern) })}</span>
      </div>
      <div className="mt-2">
        <Cube3DGuide whiteTop
          state={frame.state}
          previousState={frame.previousState}
          move={frame.move}
          step={frame.id}
          transition={frame.move ? "move" : "idle"}
          transitionId={frame.id}
          turnDurationMs={Math.min(400, BASE_STEP_MS / speed - 100)}
          surface="light"
          initialOrbit={0.55}
          initialPitch={0.3}
          stageHeight={stageHeight}
          fitStage={fitStage}
        />
      </div>

      <ol aria-label={t("play.patternAlgorithm")} className="m-0 mt-3 flex list-none flex-wrap gap-1.5 p-0 font-mono text-sm">
        {tokens.map((token, index) => (
          <li key={`${index}-${token}`}>
            <MoveChip
              inset
              state={moveStateAt(index + 1, step)}
              onClick={() => {
                setPlaying(false);
                goTo(index + 1);
              }}
            >
              {token}
            </MoveChip>
          </li>
        ))}
      </ol>

      <div className="mt-3">
        <PlaybackButtons
          labels={{
            restart: t("play.patternRestart"),
            previous: t("play.patternPrev"),
            play: t("play.patternPlay"),
            pause: t("play.patternPause"),
            next: t("play.patternNext"),
            end: t("play.patternEnd"),
            speed: t("play.patternSpeed"),
          }}
          playing={playing}
          atStart={step === 0}
          atEnd={step >= trace.length}
          onRestart={() => { setPlaying(false); goTo(0); }}
          onPrevious={() => { setPlaying(false); goTo(step - 1); }}
          onToggle={togglePlay}
          onNext={() => { setPlaying(false); goTo(step + 1); }}
          onEnd={() => { setPlaying(false); goTo(trace.length); }}
          speed={speed}
          onSpeedChange={setSpeed}
        />
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" className={buttonClass("secondary", "sm")} onClick={copy}>
          <ClipboardCopy className="text-base" aria-hidden="true" />
          {t("play.patternCopy")}
        </button>
        <button type="button" className={buttonClass("secondary", "sm")} onClick={share}>
          <Share2 className="text-base" aria-hidden="true" />
          {t("play.patternShare")}
        </button>
        <button type="button" className={cn(buttonClass("primary", "sm"), "ml-auto")} onClick={() => onPractice(pattern)}>
          <Puzzle className="text-base" aria-hidden="true" />
          {t("play.patternPractice")}
        </button>
      </div>
    </section>
  );
}
