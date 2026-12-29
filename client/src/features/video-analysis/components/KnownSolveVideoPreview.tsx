import { useEffect, useReducer, useRef, useState } from "react";
import { Link } from "wouter";
import { Button, buttonClass } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormControls";
import { FilePicker } from "@/components/common/FilePicker";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { pageContainerClass } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import { CFOP_CLOUD_APPLIED_EVENT, CFOP_CLOUD_SYNC_EVENT } from "@/lib/cloudSyncSignal";
import { formatDateTime, localeOf } from "@/lib/locale";
import { formatSolveTime, type SolveHistoryEntry } from "@/lib/solveHistory";
import { isSameVideoSolveTarget, previewInspection, readVideoSolveTarget } from "@/lib/videoSolveLink";
import { autoReadVideo } from "../engine/autoRead";
import { LocalVideoError } from "../lib/localMedia";
import { detectFps, probeDurationMs } from "../lib/detectFps";
import { checkReconstruction } from "../lib/reconstruction";
import { EMPTY_SESSION, MAX_SESSION_MOVES, sessionReducer } from "../lib/manualSession";
import { isFlagged, nextFlaggedIndex } from "../lib/flaggedMoves";
import { ManualEditor } from "./ManualEditor";
import { VideoReplayPanel } from "./VideoReplayPanel";
import { VideoReferenceComparisonPanel } from "./VideoReferenceComparisonPanel";
import { VideoPlayer, MAX_VIDEO_SECONDS, type VideoPlayerHandle } from "./VideoPlayer";

/** A read-only comparison. The source Timer solve is never edited and the preview is never saved or synced. */
export function KnownSolveVideoPreview({ entry }: { entry: SolveHistoryEntry | null }) {
  const { t } = useLanguage();
  if (!entry) return (
    <div className={pageContainerClass("wide")}>
      <h1 className="text-xl font-semibold">{t("video.preview.title")}</h1>
      <p role="alert" className="mt-3 text-sm text-danger">{t("video.preview.unavailable")}</p>
      <Link href="/history" className={buttonClass("soft") + " coarse:min-h-11"}>{t("video.preview.back")}</Link>
    </div>
  );
  return <SolvePreview key={entry.id} entry={entry} />;
}

function SolvePreview({ entry }: { entry: SolveHistoryEntry }) {
  const { t, language } = useLanguage();
  // Store an immutable snapshot of the selected solve for this review. Recheck it before starting recognition.
  const [target] = useState(entry);
  const [source, setSource] = useState<{ blob: File; url: string } | null>(null);
  const [orientation, setOrientation] = useState<string | null>(null);
  const [session, dispatch] = useReducer(sessionReducer, { ...EMPTY_SESSION, scramble: target.input, inspection: "" });
  const [progress, setProgress] = useState<number | null>(null);
  const [invalidated, setInvalidated] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [fps, setFps] = useState(30);
  const [timeMs, setTimeMs] = useState<number | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  // Reading temporarily unmounts the editor. Keep the pending input with its
  // exact clip/orientation until a different preview or replacement is accepted.
  const [moveInputText, setMoveInputText] = useState("");
  const player = useRef<VideoPlayerHandle>(null);
  const picker = useRef<HTMLInputElement>(null);
  const abort = useRef<AbortController | null>(null);
  const inspection = orientation === null ? null : previewInspection(orientation);
  const reading = progress !== null;
  const flagged = session.moves.filter(isFlagged).length;

  useEffect(() => () => { if (source) URL.revokeObjectURL(source.url); }, [source]);
  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => {
    const validate = () => {
      if (isSameVideoSolveTarget(target, readVideoSolveTarget(target.id))) return;
      abort.current?.abort();
      abort.current = null;
      setProgress(null);
      setInvalidated(true);
      setSource(null);
    };
    const events = ["storage", CFOP_CLOUD_APPLIED_EVENT, CFOP_CLOUD_SYNC_EVENT];
    events.forEach(event => window.addEventListener(event, validate));
    return () => events.forEach(event => window.removeEventListener(event, validate));
  }, [target]);

  const resetMoves = (nextInspection = inspection ?? "") => {
    dispatch({ type: "load", session: { ...EMPTY_SESSION, scramble: target.input, inspection: nextInspection } });
    setSelected(null);
    setMoveInputText("");
    setMessage(null);
  };

  const selectFile = (file: File) => {
    if (abort.current) return;
    if (!file.type.startsWith("video/")) {
      setMessage(t("video.drop.notVideo"));
      return;
    }
    setOrientation(null);
    setTimeMs(null);
    resetMoves("");
    setSource({ blob: file, url: URL.createObjectURL(file) });
  };

  const selectOrientation = (value: string) => {
    setOrientation(value);
    resetMoves(previewInspection(value) ?? "");
  };

  const read = async () => {
    if (invalidated || !source || inspection === null || abort.current) return;
    if (!isSameVideoSolveTarget(target, readVideoSolveTarget(target.id))) {
      setInvalidated(true);
      setSource(null);
      return;
    }
    // Keep the corrected preview until a replacement actually arrives. A
    // failure or cancellation must not discard the previously logged moves.
    setMessage(null);
    const controller = new AbortController();
    abort.current = controller;
    setProgress(0);
    try {
      const duration = await probeDurationMs(source.blob, controller.signal);
      if (controller.signal.aborted) return;
      if (duration > MAX_VIDEO_SECONDS * 1000 + 500) {
        setMessage(t("video.fileTooLong"));
        return;
      }
      if (duration <= 0) {
        setMessage(t("video.local.duration"));
        return;
      }
      const detected = await detectFps(source.blob, 1500, controller.signal);
      if (controller.signal.aborted) return;
      setFps(detected);
      const result = await autoReadVideo({
        source: source.blob,
        scramble: target.input,
        inspection,
        durationMs: duration,
        fps: detected,
        signal: controller.signal,
        onProgress: (done, total) => { if (!controller.signal.aborted) setProgress(total > 0 ? done / total : 0); },
      });
      if (controller.signal.aborted) return;
      if (!isSameVideoSolveTarget(target, readVideoSolveTarget(target.id))) {
        setInvalidated(true);
        setSource(null);
        return;
      }
      if (result.failure || !result.moves.length) {
        setMessage(t("video.auto.empty"));
        return;
      }
      if (result.moves.length > MAX_SESSION_MOVES) {
        setMessage(t("video.issue.tooManyMoves"));
        return;
      }
      // Ignore any inferred scramble/orientation. The independently saved input remains fixed.
      setSelected(null);
      setMoveInputText("");
      dispatch({ type: "load", session: {
        scramble: target.input, inspection, startMs: result.moves[0].startMs,
        endMs: result.moves.at(-1)!.endMs, moves: result.moves,
      } });
    } catch (error) {
      if (!controller.signal.aborted) setMessage(t(error instanceof LocalVideoError ? (error.reason === "duration" ? "video.local.duration" : error.reason === "timeout" ? "video.local.timeout" : "video.cannotPlay") : "video.auto.failed"));
    } finally {
      if (abort.current === controller) {
        abort.current = null;
        setProgress(null);
      }
    }
  };

  const seek = (index: number) => {
    setSelected(index + 1);
    player.current?.seekMs(index < 0 ? Math.max(0, (session.moves[0]?.startMs ?? 0) - 1) : session.moves[index].endMs);
  };
  const solved = session.moves.length > 0 && checkReconstruction({ ...session, scramble: target.input, inspection: inspection ?? "" }).valid;
  const first = session.moves[0]?.startMs;
  const last = session.moves.at(-1)?.endMs;
  const videoDuration = first !== undefined && last !== undefined ? Math.max(0, last - first) : null;
  return (
    <div className={pageContainerClass("wide", "max-md:pb-2")}>
      <div className="mx-auto max-w-3xl space-y-4" data-testid="known-video-preview">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-xl font-semibold">{t("video.preview.title")}</h1>
          <Link href="/history" className={buttonClass("soft", "sm") + " coarse:min-h-11"}>{t("video.preview.back")}</Link>
        </div>
        <section className="space-y-2 rounded-card bg-surface-2 p-4">
          <h2 className="text-sm font-semibold">{t("video.preview.savedTime")}</h2>
          <p className="text-2xl font-semibold tabular-nums">{formatSolveTime(target.elapsedMs)}</p>
          <p className="text-xs text-muted">{formatDateTime(target.createdAt, localeOf(language))}</p>
          <p className="text-sm font-mono break-words" data-testid="known-video-scramble">{target.input}</p>
        </section>
        <p className="rounded-card bg-surface-2 p-3 text-sm text-muted">{t("video.preview.disclaimer")}</p>
        {invalidated ? <p role="alert" className="text-sm text-danger">{t("video.preview.changed")}</p> : null}
        {!invalidated ? (
        <>
        <FilePicker ref={picker} accept="video/*" label={t("video.drop.pick")} onFile={selectFile} data-testid="known-video-file" />
        <Button type="button" variant="soft" className="coarse:min-h-11" disabled={reading} onClick={() => picker.current?.click()}>{t(source ? "video.preview.chooseAnother" : "video.drop.pick")}</Button>
        {source ? (
          <>
            <Button type="button" variant="ghost" className="coarse:min-h-11" disabled={reading} onClick={() => { setSource(null); setOrientation(null); resetMoves(""); }}>{t("video.removeVideo")}</Button>
            <div className={inspection !== null ? "grid items-start gap-4 md:grid-cols-2" : undefined}>
              <VideoPlayer key={source.url} ref={player} src={source.url} fps={fps} onFpsChange={setFps} onTime={setTimeMs} onError={reason => { setTimeMs(null); setMessage(t(reason === "long" ? "video.fileTooLong" : "video.cannotPlay")); }} />
              {inspection !== null ? <div data-testid="known-video-cube-net"><VideoReplayPanel session={session} selected={selected} timeMs={timeMs} hasVideo knownStart onSelect={seek} /></div> : null}
            </div>
            <section className="space-y-3">
              <h2 className="font-semibold">{t("video.preview.orientation")}</h2>
              <p className="text-sm text-muted">{t("video.preview.orientationHint")}</p>
              <div className="flex flex-wrap gap-2">
                <Button className="coarse:min-h-11" variant={orientation === "" ? "selected" : "soft"} aria-pressed={orientation === ""} disabled={reading} onClick={() => selectOrientation("")}>{t("video.preview.wca")}</Button>
                <Button className="coarse:min-h-11" variant={orientation === "z2" ? "selected" : "soft"} aria-pressed={orientation === "z2"} disabled={reading} onClick={() => selectOrientation("z2")}>{t("video.preview.flipped")}</Button>
              </div>
              <label className="block text-sm" htmlFor="known-video-orientation">{t("video.preview.customOrientation")}</label>
              <Input id="known-video-orientation" value={orientation ?? ""} placeholder="x y' z2" maxLength={80} aria-invalid={orientation !== null && inspection === null} disabled={reading} autoComplete="off" spellCheck={false} onChange={event => selectOrientation(event.target.value)} />
              {orientation !== null && inspection === null ? <p className="text-sm text-danger">{t("video.preview.invalidOrientation")}</p> : null}
              <Button className="coarse:min-h-11" disabled={reading || inspection === null} onClick={() => void read()} data-testid="known-video-read">{t("video.preview.read")}</Button>
              {reading ? (
                <div className="space-y-2">
                  <ProgressBar label={t("video.reading.title")} value={Math.round((progress ?? 0) * 100)} />
                  <Button variant="soft" className="coarse:min-h-11" onClick={() => { abort.current?.abort(); abort.current = null; setProgress(null); }}>{t("video.auto.cancel")}</Button>
                </div>
              ) : null}
            </section>
            {!reading && inspection !== null ? (
              <section className="space-y-3">
                <h2 className="font-semibold">{t("video.preview.estimated")}</h2>
                {session.moves.length ? (
                  <>
                    <p role="status" className={solved ? "text-sm text-success" : "text-sm text-danger"}>{t(solved ? "video.preview.solves" : "video.preview.notSolved")}</p>
                    {videoDuration !== null ? <p className="text-sm text-muted">{t("video.preview.videoTime", { time: formatSolveTime(videoDuration) })}</p> : null}
                    <div className="flex flex-wrap gap-2">
                      {session.moves.map((move, index) => (
                        <Button key={index} size="sm" className="coarse:min-h-11" variant={selected === index + 1 ? "selected" : isFlagged(move) ? "warning" : "soft"}
                          aria-label={`${move.move} · ${t("video.seek", { time: formatSolveTime(move.endMs) })}`} onClick={() => seek(index)}>{move.move}</Button>
                      ))}
                    </div>
                    {flagged > 0 ? <Button variant="soft" className="coarse:min-h-11" onClick={() => {
                      const next = nextFlaggedIndex(session.moves, (selected ?? 0) - 1);
                      if (next !== null) seek(next);
                    }}>{t("video.nextFlagged", { count: flagged })}</Button> : null}
                  </>
                ) : null}
                <ManualEditor moves={session.moves} dispatch={dispatch} nowMs={() => player.current?.currentMs() ?? 0} onSelect={setSelected} timeMs={timeMs} pointMarks={session}
                  moveInputDraft={{ text: moveInputText, onChange: setMoveInputText }} />
              </section>
            ) : null}
            {!reading && inspection !== null && session.moves.length > 0 ? (
              <VideoReferenceComparisonPanel scramble={target.input} inspection={inspection} session={session} sourceKey={source.url}
                isCurrent={() => isSameVideoSolveTarget(target, readVideoSolveTarget(target.id))}
                onTargetChanged={() => { setInvalidated(true); setSource(null); }} />
            ) : null}
          </>
        ) : null}
        </>
        ) : null}
        {!invalidated && message ? <p role="alert" className="text-sm text-danger">{message}</p> : null}
      </div>
    </div>
  );
}
