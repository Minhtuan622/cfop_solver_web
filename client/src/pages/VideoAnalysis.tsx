import { publicOrigin } from "@/lib/nativeApp";
import { ErrorNote } from "@/components/ui/ErrorNote";
import { FilePicker } from "@/components/common/FilePicker";
import { copyText } from "@/lib/copyText";
import { useCallback, useEffect, useMemo, useReducer, useRef, useState, useSyncExternalStore } from "react";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { Button } from "@/components/ui/Button";
import { PageOptions } from "@/components/common/PageOptions";
import { OptionsGroup, OptionsRow } from "@/components/common/OptionsSheet";
import { Download, FileUp, Link2, Pencil, RotateCcw } from "@/components/ui/Icon";
import { pageContainerClass } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  ChooseVideo,
  clearVideoDraft,
  compactInferredScramble,
  decodeShareHash,
  detectFps,
  EMPTY_SESSION,
  encodeShareHash,
  groupMovesByPhase,
  isEmptyDraft,
  isFlagged,
  manualSessionSchema,
  ManualEditor,
  KnownSolveVideoPreview,
  MAX_SESSION_MOVES,
  MAX_VIDEO_SECONDS,
  nextFlaggedIndex,
  probeDurationMs,
  readVideoDraft,
  RecorderPanel,
  sessionReducer,
  sessionToHistoryEntry,
  SolveResult,
  VideoPlayer,
  VideoReplayPanel,
  writeVideoDraft,
  YouTubePlayer,
  type SessionAction,
  type VideoPlayerHandle,
} from "@/features/video-analysis";
import { SolveAnalysisDialog } from "@/features/timer";
import { inferManualSession, type ManualSession } from "@/features/video-analysis/lib/manualSession";
import { replayTimingValid } from "@/features/video-analysis/lib/replayCursor";
import { LocalVideoError, mediaAbortError } from "@/features/video-analysis/lib/localMedia";
import { autoReadVideo } from "@/features/video-analysis/engine/autoRead";
import { CAPTURE_DENIED, CAPTURE_LAGGED, CAPTURE_STALLED, captureReadVideo, captureSupported } from "@/features/video-analysis/engine/captureRead";
import { downloadFile } from "@/lib/browserDownload";
import { isVideoSolvePreviewHash, readVideoSolveTarget, videoSolveIdFromHash } from "@/lib/videoSolveLink";
import { addSolveHistory, SolveHistoryStorageError, formatSolveTime, type SolveHistoryEntry } from "@/lib/solveHistory";

type StandaloneEdit = { action: SessionAction; infer: boolean };
function updateStandaloneSession(state: ManualSession, { action, infer }: StandaloneEdit): ManualSession {
  const next = sessionReducer(state, action);
  return infer ? inferManualSession(next) ?? state : next;
}

const EXPORT_SCHEMA = "cfop-video-session";
const AUTO_NOT_READY = "auto-not-ready";
const AUTO_TOO_LONG = "auto-too-long";

type Source = { kind: "file"; url: string; blob: Blob; name: string; referenceOnly?: boolean } | { kind: "youtube"; id: string };

const hashEvents = ["hashchange", "popstate", "pushState", "replaceState"];
const subscribeHash = (notify: () => void) => {
  hashEvents.forEach(event => window.addEventListener(event, notify));
  return () => hashEvents.forEach(event => window.removeEventListener(event, notify));
};

export default function VideoAnalysis() {
  const hash = useSyncExternalStore(subscribeHash, () => window.location.hash, () => "");
  // Keep linked review isolated: never reuse, overwrite or save the independent video draft.
  if (isVideoSolvePreviewHash(hash)) {
    return <KnownSolveVideoPreview entry={readVideoSolveTarget(videoSolveIdFromHash(hash))} />;
  }
  return <StandaloneVideoAnalysis />;
}

/**
 * Ba trạng thái, mỗi lúc một cái: chọn video → đang đọc → kết quả. Đầu vào chỉ là video (file, link YouTube hoặc quay trực tiếp);
 * engine tự suy ra scramble và hướng cầm, nên không có ô nhập nào ngoài việc chọn video.
 */
function StandaloneVideoAnalysis() {
  const { t } = useLanguage();
  const player = useRef<VideoPlayerHandle>(null);
  const importInput = useRef<HTMLInputElement>(null);
  const importIntent = useRef(0);
  const referenceInput = useRef<HTMLInputElement>(null);
  const [draft] = useState(() => readVideoDraft());
  const [shared] = useState(() => decodeShareHash(window.location.hash));
  /** Mở link của người khác khi máy đang có bản nháp riêng: chỉ xem, không ghi đè bản nháp đó. */
  const [guest, setGuest] = useState(() => Boolean(shared && draft && JSON.stringify(shared) !== JSON.stringify(draft.session)));
  useEffect(() => {
    // Đã nạp phiên từ link thì bỏ phần `#s=…` để tải lại trang không đè lên bản đang sửa. Đang xem nhờ thì giữ link lại.
    if (shared && !guest) window.history.replaceState(null, "", window.location.pathname + window.location.search);
  }, [shared, guest]);
  const [session, rawDispatch] = useReducer(updateStandaloneSession, shared ?? draft?.session ?? EMPTY_SESSION);
  const [source, setSource] = useState<Source | null>(null);
  const [recording, setRecording] = useState(false);
  const [videoError, setVideoError] = useState<"play" | "long" | "youtube" | null>(null);
  const [fps, setFps] = useState(30);
  const [timeMs, setTimeMs] = useState(0);
  const [clockReady, setClockReady] = useState(false);
  const reportClock = useCallback((ms: number) => { setTimeMs(ms); setClockReady(true); }, []);
  const [selected, setSelected] = useState<number | null>(null);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [saved, setSaved] = useState<SolveHistoryEntry | null>(null);
  const [analysis, setAnalysis] = useState<SolveHistoryEntry | null>(null);
  const [editing, setEditing] = useState(false);
  /** Đọc tự động không được (hoặc người dùng bỏ qua): giữ video và cho nhập nước tay. */
  const [manual, setManual] = useState(false);
  const skipToManual = useRef(false);
  const [progress, setProgress] = useState<number | null>(null);
  const abort = useRef<AbortController | null>(null);
  const referenceAbort = useRef<AbortController | null>(null);
  const referenceUrl = useRef<string | null>(null);
  const releaseReferenceUrl = useCallback(() => {
    if (referenceUrl.current) URL.revokeObjectURL(referenceUrl.current);
    referenceUrl.current = null;
  }, []);
  const [referencePending, setReferencePending] = useState(false);
  const cancelReference = useCallback(() => {
    referenceAbort.current?.abort();
    referenceAbort.current = null;
    setReferencePending(false);
  }, []);

  /** Mọi thay đổi phiên làm kết quả đã lưu hết còn đúng. */
  const dispatch = useCallback((action: SessionAction) => {
    const infer = manual && ["addMoves", "editMove", "retimeMove", "removeMove", "removeLast", "clearMoves"].includes(action.type);
    if (infer) {
      const candidate = sessionReducer(session, action);
      if (action.type === "addMoves" && candidate === session) return false;
      if (!inferManualSession(candidate)) {
        setMessage({ tone: "error", text: t("video.manual.invalidDraft") });
        return false;
      }
      setMessage(null);
    }
    cancelReference();
    rawDispatch({ action, infer });
    setSaved(null);
    if (action.type !== "markStart" && action.type !== "markEnd") setSelected(null);
    return true;
  }, [manual, session, t, cancelReference]);

  useEffect(() => () => {
    if (source?.kind !== "file") return;
    if (!source.referenceOnly) URL.revokeObjectURL(source.url);
    else if (referenceUrl.current === source.url) releaseReferenceUrl();
  }, [source, releaseReferenceUrl]);
  useEffect(() => () => {
    importIntent.current += 1;
    abort.current?.abort();
    referenceAbort.current?.abort();
    releaseReferenceUrl();
  }, [releaseReferenceUrl]);
  useEffect(() => {
    if (guest) return;
    const next = { videoName: undefined, session };
    if (isEmptyDraft(next)) clearVideoDraft();
    else writeVideoDraft(next);
  }, [session, guest]);

  const reading = progress !== null;
  const hasResult = session.moves.length > 0;
  const entry = useMemo(() => (hasResult ? sessionToHistoryEntry(session) : null), [hasResult, session]);
  const flaggedCount = useMemo(() => session.moves.filter(isFlagged).length, [session.moves]);
  const groups = useMemo(() => groupMovesByPhase(session.moves, session.startMs ?? 0, entry?.phaseSplits), [session.moves, session.startMs, entry]);
  const now = useCallback(() => player.current?.currentMs() ?? timeMs, [timeMs]);

  const read = async (target: Source) => {
    if (abort.current) return;
    const controller = new AbortController();
    abort.current = controller;
    setProgress(0);
    setMessage(null);
    skipToManual.current = false;
    let metadataReady = false;
    try {
      let result;
      const common = { signal: controller.signal, onProgress: (done: number, total: number) => { if (!controller.signal.aborted) setProgress(total > 0 ? done / total : 0); } };
      if (target.kind === "file") {
        const length = await probeDurationMs(target.blob, controller.signal);
        if (length > MAX_VIDEO_SECONDS * 1000 + 500) throw new Error(AUTO_TOO_LONG);
        if (length <= 0) throw new LocalVideoError("duration");
        metadataReady = true;
        const detected = await detectFps(target.blob, 1500, controller.signal);
        if (controller.signal.aborted) throw mediaAbortError();
        setFps(detected);
        result = await autoReadVideo({ ...common, source: target.blob, fps: detected, durationMs: length });
      } else {
        const handle = player.current;
        const element = handle?.captureElement?.();
        const length = handle?.durationMs?.() ?? 0;
        if (!handle || !element || length <= 0) throw new Error(AUTO_NOT_READY);
        if (length > MAX_VIDEO_SECONDS * 1000 + 500) throw new Error(AUTO_TOO_LONG);
        result = await captureReadVideo({
          ...common,
          fps,
          durationMs: length,
          element,
          clock: { currentMs: () => handle.currentMs(), playFromStart: () => handle.playFromStart?.(), pause: () => handle.pause?.() },
        });
      }
      if (controller.signal.aborted) throw mediaAbortError();
      if (result.failure || !result.moves.length) {
        setMessage({ tone: "error", text: t(result.failure === "no-cube" ? "video.error.noCube" : result.failure === "no-solved-end" ? "video.error.noSolved" : result.failure === "no-observed-turns" ? (target.kind === "file" ? "video.error.noObservedTurns" : "video.error.noObservedTurnsLinked") : "video.auto.empty") });
        if (target.kind === "file") setManual(true);
        return;
      }
      // Do not replace a restorable draft with an engine result that the
      // same draft/import schema would discard on reload.
      if (result.moves.length > MAX_SESSION_MOVES) {
        setMessage({ tone: "error", text: t("video.issue.tooManyMoves") });
        if (target.kind === "file") setManual(true);
        return;
      }
      const inferred = result.scramble ?? "";
      const scramble = compactInferredScramble(inferred, result.moves);
      const next = manualSessionSchema.safeParse({
        scramble, inspection: "", startMs: result.moves[0].startMs,
        endMs: result.moves[result.moves.length - 1].endMs, moves: result.moves,
      });
      if (!next.success) {
        setMessage({ tone: "error", text: t("video.auto.invalidDraft") });
        if (target.kind === "file") setManual(true);
        return;
      }
      dispatch({ type: "load", session: next.data });
      if (scramble !== inferred) setMessage({ tone: "ok", text: t("video.auto.compactScramble") });
    } catch (error) {
      if (!controller.signal.aborted && !(error instanceof DOMException && error.name === "AbortError")) {
        const reason = error instanceof Error ? error.message : "";
        const key =
          reason === CAPTURE_DENIED ? "video.auto.denied"
          : reason === CAPTURE_STALLED ? "video.auto.stalled"
          : reason === CAPTURE_LAGGED ? "video.auto.lagged"
          : reason === AUTO_NOT_READY ? "video.auto.notReady"
          : reason === AUTO_TOO_LONG ? "video.fileTooLong"
          : error instanceof LocalVideoError ? (error.reason === "duration" ? "video.local.duration" : error.reason === "timeout" ? "video.local.timeout" : "video.cannotPlay")
          : "video.auto.failed";
        setMessage({ tone: "error", text: t(key) });
        if (target.kind === "file") {
          if (metadataReady && !(error instanceof LocalVideoError && error.reason === "decode")) setManual(true);
          else setSource(null);
        }
      } else if (target.kind === "file") {
        if (skipToManual.current) setManual(true);
        else setSource(null);
      }
    } finally {
      setProgress(null);
      abort.current = null;
    }
  };

  // A restored trace is independent of local media. Reattaching a reference
  // must not run recognition, modify the trace, or certify clip identity.
  const attachReference = async (file: File) => {
    if (source || reading || !hasResult) return;
    cancelReference();
    if (!file.type.startsWith("video/")) {
      setMessage({ tone: "error", text: t("video.drop.notVideo") });
      return;
    }
    if (!replayTimingValid(session.moves)) {
      setMessage({ tone: "error", text: t("video.reference.invalidTiming") });
      return;
    }
    const controller = new AbortController();
    referenceAbort.current = controller;
    setReferencePending(true);
    setMessage(null);
    try {
      const duration = await probeDurationMs(file, controller.signal);
      if (controller.signal.aborted) return;
      if (!Number.isFinite(duration) || duration <= 0) throw new LocalVideoError("duration");
      if (duration > MAX_VIDEO_SECONDS * 1000 + 500) throw new Error(AUTO_TOO_LONG);
      const requiredMs = Math.max(session.startMs ?? 0, session.endMs ?? 0,
        ...session.moves.map(move => move.endMs));
      if (requiredMs > duration) {
        setMessage({ tone: "error", text: t("video.reference.tooShort") });
        return;
      }
      const detected = await detectFps(file, 1500, controller.signal);
      if (controller.signal.aborted) return;
      setFps(detected);
      setVideoError(null);
      setTimeMs(0);
      setClockReady(false);
      setSelected(null);
      releaseReferenceUrl();
      const url = URL.createObjectURL(file);
      referenceUrl.current = url;
      setSource({ kind: "file", blob: file, name: file.name, url, referenceOnly: true });
    } catch (error) {
      if (!controller.signal.aborted) setMessage({ tone: "error", text: t(error instanceof Error && error.message === AUTO_TOO_LONG ? "video.fileTooLong" : "video.reference.unreadable") });
    } finally {
      if (referenceAbort.current === controller) {
        referenceAbort.current = null;
        setReferencePending(false);
      }
    }
  };
  const detachReference = useCallback(() => {
    if (source?.kind !== "file" || !source.referenceOnly) return;
    releaseReferenceUrl();
    setSource(current => current?.kind === "file" && current.referenceOnly ? null : current);
    setVideoError(null);
    setTimeMs(0);
    setClockReady(false);
    setSelected(null);
  }, [source, releaseReferenceUrl]);
  // Removing the last reconstruction move leaves no trace to review and
  // hides the result menu. Do not retain an inaccessible local reference.
  useEffect(() => { if (!hasResult) detachReference(); }, [hasResult, detachReference]);

  const useBlob = (blob: Blob, name: string) => {
    setGuest(false);
    importIntent.current += 1;
    releaseReferenceUrl();
    setVideoError(null);
    setTimeMs(0);
    setClockReady(false);
    const next: Source = { kind: "file", url: URL.createObjectURL(blob), blob, name };
    setSource(next);
    void read(next);
  };
  const useYoutube = (id: string) => {
    setGuest(false);
    importIntent.current += 1;
    releaseReferenceUrl();
    setVideoError(null);
    setTimeMs(0);
    setClockReady(false);
    setSource({ kind: "youtube", id });
  };

  const startOver = () => {
    importIntent.current += 1;
    abort.current?.abort();
    releaseReferenceUrl();
    setSource(null);
    setManual(false);
    setEditing(false);
    setSelected(null);
    setMessage(null);
    dispatch({ type: "load", session: EMPTY_SESSION });
  };

  const goToNextFlagged = () => {
    const index = nextFlaggedIndex(session.moves, (selected ?? 0) - 1);
    if (index === null) return;
    player.current?.seekMs(session.moves[index].endMs);
    setSelected(index + 1);
    // Đưa đúng nước đang xét vào tầm nhìn (danh sách nước có thể nằm xa phía dưới).
    window.requestAnimationFrame(() => {
      document.querySelector('[data-testid="video-move-list"] [aria-current="step"]')?.scrollIntoView?.({ block: "center" });
    });
  };
  const selectMove = (index: number) => {
    player.current?.seekMs(index < 0 ? Math.max(0, (session.moves[0]?.startMs ?? 0) - 1) : session.moves[index].endMs);
    setSelected(index + 1);
  };

  // Bấm đúp nhanh hơn một lần vẽ thì nút chưa kịp khoá, nên nhớ luôn phiên đã lưu.
  const savedSession = useRef<typeof session | null>(null);
  const save = () => {
    if (!entry || savedSession.current === session) return;
    savedSession.current = session;
    try {
      const stored = addSolveHistory(entry);
      setSaved(stored);
      setAnalysis(stored);
      setMessage({ tone: "ok", text: t("video.saved") });
    } catch (error) {
      savedSession.current = null;
      if (!(error instanceof SolveHistoryStorageError)) throw error;
      setMessage({ tone: "error", text: t("timer.historySaveFailed") });
    }
  };
  const copyShareLink = async () => {
    const link = `${publicOrigin()}${window.location.pathname}${encodeShareHash(session)}`;
    if (await copyText(link)) setMessage({ tone: "ok", text: t("video.shareCopied") });
    else setMessage({ tone: "error", text: t("video.shareFailed") });
  };
  const exportJson = () => downloadFile("cfop-video-session.json", "application/json", JSON.stringify({ schema: EXPORT_SCHEMA, version: 1, session }, null, 2));
  const importJson = async (file: File) => {
    const intent = ++importIntent.current;
    try {
      const text = await file.text();
      if (intent !== importIntent.current) return;
      const payload = JSON.parse(text) as { schema?: string; session?: unknown };
      if (payload.schema !== EXPORT_SCHEMA) throw new Error("schema");
      const imported = manualSessionSchema.parse(payload.session);
      setGuest(false);
      dispatch({ type: "load", session: imported });
      setManual(false);
      // The JSON contains no media identity. Detach any previous clip,
      // including an original read source, not only reference attachments.
      releaseReferenceUrl();
      setSource(null);
      setVideoError(null);
      setTimeMs(0);
      setClockReady(false);
      setMessage(null);
    } catch {
      if (intent === importIntent.current) setMessage({ tone: "error", text: t("video.importFailed") });
    }
  };

  const youtubeId = source?.kind === "youtube" ? source.id : null;
  const showFilePlayer = source?.kind === "file" && (hasResult || manual) && !reading;
  const playerNode = youtubeId ? (
    <YouTubePlayer ref={player} videoId={youtubeId} fps={fps} onFpsChange={setFps} onTime={reportClock} onError={setVideoError} />
  ) : showFilePlayer ? (
    <VideoPlayer ref={player} src={source.url} fps={fps} onFpsChange={setFps} onTime={reportClock} onError={setVideoError} />
  ) : null;

  const sideEditor = manual && Boolean(playerNode) && !reading;
  const editorNode = (hasResult || manual) && (editing || manual) && !reading
    ? <ManualEditor moves={session.moves} dispatch={dispatch} nowMs={now} timeMs={playerNode && clockReady && !videoError ? timeMs : null} onSelect={setSelected}
        pointMarks={source?.kind === "file" ? session : undefined} />
    : null;
  const replayNode = hasResult && !reading
    ? <VideoReplayPanel session={session} selected={selected} timeMs={clockReady && !videoError ? timeMs : null} hasVideo={Boolean(playerNode)} onSelect={selectMove} />
    : null;

  return (
    <div className={pageContainerClass("wide", "max-md:pb-2")}>
      <h1 className="sr-only">{t("video.title")}</h1>
      <div className="mx-auto max-w-5xl">
      <div className="space-y-4">
        {guest && draft ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-card bg-surface-2 px-3 py-2" role="status">
            <p className="m-0 min-w-0 text-sm">{t("video.shared.keepsDraft")}</p>
            <Button type="button" size="xs" variant="soft" className="min-h-11" onClick={() => { startOver(); setGuest(false); dispatch({ type: "load", session: draft.session }); }}>
              {t("video.shared.openDraft")}
            </Button>
          </div>
        ) : null}
        {/* Có nước đáng ngờ thì nói ngay đầu trang, trước mô hình và các chỉ số. */}
        {flaggedCount && !reading ? (
          <div className="flex flex-wrap items-center gap-2 rounded-card border-l-2 border-warning bg-surface-2 px-3 py-2">
            <p className="min-w-0 text-sm">{t("video.result.flagged", { count: flaggedCount })}</p>
            <Button type="button" size="xs" variant="soft" className="min-h-11" onClick={goToNextFlagged} data-testid="video-next-flagged">
              {t("video.nextFlagged", { count: flaggedCount })}
            </Button>
            {!source ? <p className="w-full text-xs text-muted">{t("video.result.noSource")}</p> : null}
          </div>
        ) : null}
        {source?.kind === "file" && source.referenceOnly ? <p className="text-xs text-muted">{t("video.reference.notice")}</p> : null}
        {referencePending ? <div className="flex items-center gap-2 text-sm" role="status">
          <span>{t("video.reference.checking")}</span>
          <Button type="button" variant="soft" size="xs" onClick={cancelReference}>{t("video.auto.cancel")}</Button>
        </div> : null}
        {/* Trình phát luôn nằm cùng một chỗ trong cây để không bị dựng lại (mất mốc) khi thêm nước đầu tiên. */}
        <div className={playerNode && (hasResult || manual) && !reading ? "grid grid-cols-1 items-start gap-4 md:grid-cols-2 short:grid-cols-2" : "space-y-4 empty:hidden"}>
          {playerNode ? <div className="min-w-0">{playerNode}</div> : null}
          {sideEditor ? (
            <div className="min-w-0 space-y-3">
              {!hasResult ? <p className="text-sm text-muted">{t("video.manual.hint")}</p> : null}
              {editorNode}
            </div>
          ) : replayNode}
        </div>
        {sideEditor ? replayNode : null}
        {videoError ? (
          <ErrorNote>
            {t(videoError === "long" ? "video.fileTooLong" : videoError === "youtube" ? "video.youtubeFailed" : "video.cannotPlay")}
          </ErrorNote>
        ) : null}

        {reading ? (
          <div className="space-y-3 rounded-card bg-surface-2 px-6 py-10 text-center" data-testid="video-reading">
            <h2 className="text-lg font-semibold">{t("video.reading.title")}</h2>
            <ProgressBar value={Math.round((progress ?? 0) * 100)} label={t("video.reading.title")} size="md" animated className="mx-auto max-w-sm" />
            <p className="text-sm tabular-nums text-muted">{Math.round((progress ?? 0) * 100)}%</p>
            <p className="text-sm text-muted">{t(youtubeId ? "video.reading.youtubeHint" : "video.reading.hint")}</p>
            <div className="flex justify-center gap-2">
              <Button type="button" variant="soft" onClick={() => abort.current?.abort()}>
                {t("video.auto.cancel")}
              </Button>
              {source?.kind === "file" ? (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    skipToManual.current = true;
                    abort.current?.abort();
                  }}
                >
                  {t("video.reading.skip")}
                </Button>
              ) : null}
            </div>
          </div>
        ) : hasResult || manual ? (
          <>
            {manual && !hasResult && !sideEditor ? <p className="text-sm text-muted">{t("video.manual.hint")}</p> : null}
            {hasResult ? <SolveResult session={session} sourceKey={source?.kind === "file" ? `file:${source.url}` : source?.kind === "youtube" ? `youtube:${source.id}` : null} canReview={Boolean(entry)} groups={groups} selected={selected} onSelect={selectMove} /> : null}
            {!sideEditor ? editorNode : null}
            {/* Lý do chưa lưu được đứng sát nút, sau phần cần chỉnh. */}
            {!entry ? <p id="video-save-reason" className="text-sm text-muted">{t(!hasResult ? "video.save.needMove" : manual && session.startMs === session.endMs ? "video.save.needTwoMarks" : "video.result.cannotSave")}</p> : null}
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="primary" disabled={!entry || saved !== null} aria-describedby={entry ? undefined : "video-save-reason"} onClick={save}>
                {t("video.save")}
              </Button>
              {saved ? (
                <Button type="button" variant="soft" onClick={() => setAnalysis(saved)}>
                  {t("video.openAnalysis")}
                </Button>
              ) : null}
              <PageOptions className="ml-auto">
                {close => {
                  const pick = (action: () => void) => () => {
                    close();
                    action();
                  };
                  return (
                    <>
                      <OptionsGroup title={t("video.options.analysis")}>
                        <OptionsRow icon={<Pencil aria-hidden="true" />} label={t(editing ? "video.menu.editDone" : "video.menu.edit")} onClick={pick(() => setEditing(open => !open))} />
                        <OptionsRow icon={<RotateCcw aria-hidden="true" />} label={t("video.menu.another")} onClick={pick(startOver)} />
                        {!source && hasResult ? <OptionsRow disabled={referencePending} icon={<FileUp aria-hidden="true" />} label={t("video.reference.attach")} hint={t("video.reference.hint")} onClick={pick(() => referenceInput.current?.click())} /> : null}
                        {source?.kind === "file" && source.referenceOnly ? <OptionsRow icon={<FileUp aria-hidden="true" />} label={t("video.reference.detach")} onClick={pick(detachReference)} /> : null}
                      </OptionsGroup>
                      <OptionsGroup title={t("video.options.share")}>
                        <OptionsRow icon={<Link2 aria-hidden="true" />} label={t("video.share")} onClick={pick(copyShareLink)} data-testid="video-share" />
                        <OptionsRow icon={<Download aria-hidden="true" />} label={t("video.exportJson")} onClick={pick(exportJson)} />
                        <OptionsRow icon={<FileUp aria-hidden="true" />} label={t("video.importJson")} onClick={pick(() => importInput.current?.click())} />
                      </OptionsGroup>
                    </>
                  );
                }}
              </PageOptions>
            </div>
            {session.endMs !== null && timeMs > 0 ? <p className="text-xs tabular-nums text-muted">{t("video.time", { time: formatSolveTime(timeMs) })}</p> : null}
          </>
        ) : recording ? (
          <RecorderPanel
            onCancel={() => setRecording(false)}
            onRecorded={(blob, name) => {
              setRecording(false);
              useBlob(blob, name);
            }}
          />
        ) : youtubeId ? (
          <div className="flex flex-wrap items-center gap-2">
            {captureSupported() ? (
              <Button type="button" variant="primary" onClick={() => source && void read(source)} data-testid="video-auto-read">
                {t("video.youtube.read")}
              </Button>
            ) : (
              <p className="text-sm text-muted">{t("video.youtube.unsupported")}</p>
            )}
            <Button type="button" variant="ghost" onClick={() => setSource(null)}>
              {t("video.youtube.back")}
            </Button>
          </div>
        ) : (
          <ChooseVideo onFile={file => useBlob(file, file.name)} onRecord={() => setRecording(true)} onYoutube={useYoutube} />
        )}

        {message ? (
          <p role={message.tone === "error" ? "alert" : "status"} className={message.tone === "error" ? "text-sm text-danger" : "text-sm text-success"}>
            {message.text}
          </p>
        ) : null}
      </div>
      </div>
      <FilePicker ref={referenceInput} accept="video/*" label={t("video.reference.attach")} data-testid="video-review-file" onFile={attachReference} />
      <FilePicker ref={importInput} accept="application/json,.json" label={t("video.importJson")} onFile={importJson} />
      <SolveAnalysisDialog entry={analysis} onClose={() => setAnalysis(null)} />
    </div>
  );
}
