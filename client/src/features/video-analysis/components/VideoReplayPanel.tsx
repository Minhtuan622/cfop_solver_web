import { memo, useMemo, useState } from "react";
import { ErrorBoundary } from "react-error-boundary";
import { Button } from "@/components/ui/Button";
import { CubeNet } from "@/components/common/CubeNet";
import { Cube3DGuide } from "@/components/common/Cube3DGuide";
import { useLanguage } from "@/contexts/LanguageContext";
import { formatSolveTime } from "@/lib/solveHistory";
import { viewSession, type ManualSession } from "../lib/manualSession";
import { replayCursor, replayTimingValid } from "../lib/replayCursor";

const ReplayNet = memo(function ReplayNet({ state }: { state: string }) {
  return <div className="flex justify-center"><CubeNet whiteTop state={state} compact /></div>;
});

const Replay3D = memo(function Replay3D({ state, step }: { state: string; step: number }) {
  return <Cube3DGuide whiteTop state={state} step={step} transition="seek" surface="light" bare fitStage stageHeight={240} orbitKeys />;
});

/** Show a reconstructed token-boundary state, not a measured/interpolated pose.
 * It is deliberately independent of metrics and reference-solve confirmation. */
export function VideoReplayPanel({ session, selected, timeMs, hasVideo, knownStart = false, onSelect }: {
  session: ManualSession;
  selected: number | null;
  timeMs: number | null;
  hasVideo: boolean;
  knownStart?: boolean;
  onSelect: (index: number) => void;
}) {
  const { t } = useLanguage();
  const [show3D, setShow3D] = useState(false);
  const view = useMemo(() => viewSession(session), [session]);
  const timingValid = useMemo(() => replayTimingValid(session.moves), [session.moves]);
  const complete = view.states.length === session.moves.length + 1;
  const sync = hasVideo && timingValid && complete && timeMs !== null && Number.isFinite(timeMs);
  const cursor = sync ? replayCursor(session.moves, timeMs!) : { step: selected ?? 0, inMove: false };
  const step = Math.min(session.moves.length, Math.max(0, cursor.step));
  const state = view.states[step];
  const previousMove = session.moves[step - 1];
  return (
    <section className="min-w-0 space-y-3 rounded-card bg-surface-2 p-3 sm:p-4" data-testid="video-replay">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">{t("video.replay.title")}</h2>
        {state && complete ? <Button type="button" variant="soft" size="plain" className="min-h-11 px-3 text-sm" aria-pressed={show3D} onClick={() => setShow3D(value => !value)}>
          {t(show3D ? "video.replay.showNet" : "video.replay.show3d")}
        </Button> : null}
      </div>
      <p className="text-xs text-muted">{t(knownStart ? "video.replay.known" : "video.replay.inferred")}</p>
      {!complete || !state ? <p className="text-sm text-muted">{t("video.replay.invalidSequence")}</p> : (
        <>
          <p className="text-sm tabular-nums" data-testid="video-replay-cursor" data-step={step}>{t("video.replay.cursor", { step, total: session.moves.length })}{previousMove ? ` · ${previousMove.move}` : ""}</p>
          <p className="text-xs text-muted">{t(sync ? "video.replay.synced" : hasVideo ? (timingValid ? "video.replay.waitClock" : "video.replay.invalidTiming") : "video.replay.noVideo")}{sync ? ` · ${formatSolveTime(timeMs!)}` : ""}</p>
          {cursor.inMove ? <p className="text-xs text-muted" data-testid="video-replay-in-move">{t("video.replay.inMove")}</p> : null}
          {show3D ? (
            <ErrorBoundary fallback={<><p className="text-xs text-muted">{t("video.replay.fallback")}</p><ReplayNet state={state} /></>}>
              <Replay3D state={state} step={step} />
            </ErrorBoundary>
          ) : <ReplayNet state={state} />}
          {/* In manual review, controls select tokens; with trusted ordering they seek the source. */}
          {session.moves.length > 0 ? <div className="flex flex-wrap justify-center gap-2">
            <Button type="button" variant="soft" className="min-h-11" disabled={step <= 0 || (sync && step === 1 && session.moves[0]?.endMs === 0)} onClick={() => onSelect(step - 2)}>{t("video.replay.previous")}</Button>
            <Button type="button" variant="soft" className="min-h-11" disabled={step >= session.moves.length} onClick={() => onSelect(step)}>{t("video.replay.next")}</Button>
          </div> : null}
        </>
      )}
    </section>
  );
}
