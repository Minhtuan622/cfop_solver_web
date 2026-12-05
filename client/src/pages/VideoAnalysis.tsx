import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type ChangeEvent, type KeyboardEvent } from "react";
import { Link } from "wouter";
import { TimerResultsTabs } from "@/components/common/TimerResultsTabs";
import { CubeNet } from "@/components/common/CubeNet";
import { Button, buttonClass } from "@/components/ui/Button";
import { Input } from "@/components/ui/FormControls";
import { Download, FileUp, Trash2, Undo2, X } from "@/components/ui/Icon";
import { EmptyState, PageHeader, SectionCard } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  BLOCKING_ISSUES,
  decodeShareHash,
  encodeShareHash,
  isFlagged,
  nextFlaggedIndex,
  clearVideoDraft,
  EMPTY_SESSION,
  isEmptyDraft,
  manualSessionSchema,
  MovePad,
  parseMoveInput,
  parseYouTubeId,
  RecorderPanel,
  scrambleProblem,
  readVideoDraft,
  sessionIssues,
  sessionReducer,
  sessionToHistoryEntry,
  MAX_VIDEO_SECONDS,
  VideoPlayer,
  viewSession,
  YouTubePlayer,
  writeVideoDraft,
  type SessionAction,
  type VideoPlayerHandle,
} from "@/features/video-analysis";
import { SolveAnalysisDialog } from "@/features/timer";
import { autoReadVideo } from "@/features/video-analysis/engine/autoRead";
import { CAPTURE_DENIED, CAPTURE_LAGGED, CAPTURE_STALLED, captureReadVideo, captureSupported } from "@/features/video-analysis/engine/captureRead";
import { downloadFile } from "@/lib/browserDownload";
import { addSolveHistory, formatSolveTime, readSolveHistory, type SolveHistoryEntry } from "@/lib/solveHistory";

/** Khung WCA (trắng trên) → màu của ứng dụng: ứng dụng vẽ vàng trên, nên đổi U↔D và R↔L trước khi tô. */
const WCA_TO_STUDIO: Record<string, string> = { U: "D", D: "U", R: "L", L: "R", F: "F", B: "B" };
const toStudioColors = (state: string) => Array.from(state, letter => WCA_TO_STUDIO[letter] ?? letter).join("");

const ORIENTATION_PATTERN = /^(?:[xyz](?:2|')?(?: [xyz](?:2|')?)*)?$/;
const EXPORT_SCHEMA = "cfop-video-session";
const AUTO_NOT_READY = "auto-not-ready";
const AUTO_TOO_LONG = "auto-too-long";

export default function VideoAnalysis() {
  const { t } = useLanguage();
  const player = useRef<VideoPlayerHandle>(null);
  const [draft] = useState(() => readVideoDraft());
  const [shared] = useState(() => decodeShareHash(window.location.hash));
  useEffect(() => {
    // Đã nạp phiên từ link thì bỏ phần `#s=…` để tải lại trang không đè lên bản đang sửa.
    if (shared) window.history.replaceState(null, "", window.location.pathname + window.location.search);
  }, [shared]);
  const [session, rawDispatch] = useReducer(sessionReducer, shared ?? draft?.session ?? EMPTY_SESSION);
  const [videoName, setVideoName] = useState<string | undefined>(draft?.videoName);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoBlob, setVideoBlob] = useState<Blob | null>(null);
  const [videoError, setVideoError] = useState<"play" | "long" | "youtube" | null>(null);
  const [youtubeId, setYoutubeId] = useState<string | null>(null);
  const [youtubeText, setYoutubeText] = useState("");
  const [youtubeInvalid, setYoutubeInvalid] = useState(false);
  const [fps, setFps] = useState(30);
  const [timeMs, setTimeMs] = useState(0);
  const [moveText, setMoveText] = useState("");
  const [selected, setSelected] = useState<number | null>(null);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [saved, setSaved] = useState<SolveHistoryEntry | null>(null);
  const [orientationText, setOrientationText] = useState(session.inspection);
  const [confirmReset, setConfirmReset] = useState(false);
  const [analysis, setAnalysis] = useState<SolveHistoryEntry | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [autoProgress, setAutoProgress] = useState<number | null>(null);
  const autoAbort = useRef<AbortController | null>(null);

  /** Mọi thay đổi phiên làm kết quả đã lưu hết còn đúng, và bỏ nước đang chọn để lưới màu theo kịp. */
  const dispatch = useCallback((action: SessionAction) => {
    rawDispatch(action);
    setSaved(null);
    if (action.type !== "markStart" && action.type !== "markEnd") setSelected(null);
  }, []);

  useEffect(() => () => {
    if (videoUrl) URL.revokeObjectURL(videoUrl);
  }, [videoUrl]);

  useEffect(() => {
    const next = { videoName, session };
    if (isEmptyDraft(next)) clearVideoDraft();
    else writeVideoDraft(next);
  }, [session, videoName]);

  const view = useMemo(() => viewSession(session), [session]);
  const issues = useMemo(() => sessionIssues(session), [session]);
  const orientationValid = ORIENTATION_PATTERN.test(orientationText.trim().replace(/\s+/g, " "));
  const blocked = issues.some(issue => BLOCKING_ISSUES.has(issue));
  const entry = useMemo(() => (blocked ? null : sessionToHistoryEntry(session)), [blocked, session]);
  const parsed = useMemo(() => parseMoveInput(moveText), [moveText]);
  const historyScrambles = useMemo(
    () => (historyOpen ? readSolveHistory().filter(item => item.eventId === "333" && item.input).slice(0, 30) : []),
    [historyOpen]
  );

  const now = useCallback(() => player.current?.currentMs() ?? timeMs, [timeMs]);

  const onFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setVideoError(null);
    setYoutubeId(null);
    setVideoUrl(URL.createObjectURL(file));
    setVideoBlob(file);
    setVideoName(file.name);
    setTimeMs(0);
  };
  const removeVideo = () => {
    setVideoUrl(null);
    setVideoBlob(null);
    setYoutubeId(null);
    setVideoError(null);
  };
  const onRecorded = (blob: Blob, name: string) => {
    setYoutubeId(null);
    setVideoError(null);
    setVideoUrl(URL.createObjectURL(blob));
    setVideoBlob(blob);
    setVideoName(name);
    setTimeMs(0);
  };
  const openYoutube = () => {
    const id = parseYouTubeId(youtubeText);
    setYoutubeInvalid(!id);
    if (!id) return;
    setVideoUrl(null);
    setVideoBlob(null);
    setVideoError(null);
    setYoutubeId(id);
    setVideoName(`youtube:${id}`);
    setTimeMs(0);
  };

  const runAutoRead = async () => {
    const usingYoutube = youtubeId !== null;
    if ((!videoBlob && !usingYoutube) || autoProgress !== null) return;
    if (scrambleProblem(session.scramble)) {
      setMessage({ tone: "error", text: t("video.auto.needScramble") });
      return;
    }
    const controller = new AbortController();
    autoAbort.current = controller;
    setAutoProgress(0);
    setMessage(null);
    try {
      const handle = player.current;
      const durationMs = (handle?.durationMs?.() ?? 0) || 0;
      if (usingYoutube && durationMs <= 0) throw new Error(AUTO_NOT_READY);
      if (usingYoutube && durationMs > MAX_VIDEO_SECONDS * 1000 + 500) throw new Error(AUTO_TOO_LONG);
      const common = {
        scramble: session.scramble,
        inspection: session.inspection,
        fps,
        durationMs,
        signal: controller.signal,
        onProgress: (done: number, total: number) => setAutoProgress(done / total),
      };
      const element = handle?.captureElement?.();
      if (usingYoutube && (!handle || !element)) throw new Error(AUTO_NOT_READY);
      const result = usingYoutube
        ? await captureReadVideo({
            ...common,
            element: element!,
            clock: { currentMs: () => handle!.currentMs(), playFromStart: () => handle!.playFromStart?.(), pause: () => handle!.pause?.() },
          })
        : await autoReadVideo({ ...common, source: videoBlob! });
      if (!result.moves.length) {
        setMessage({ tone: "error", text: t("video.auto.empty") });
      } else {
        dispatch({
          type: "load",
          session: { ...session, startMs: result.moves[0].startMs, endMs: result.moves[result.moves.length - 1].endMs, moves: result.moves },
        });
        const flagged = result.moves.filter(isFlagged).length;
        setMessage({ tone: "ok", text: t("video.auto.done", { count: result.moves.length, flagged }) });
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        // người dùng huỷ
      } else {
        const reason = error instanceof Error ? error.message : "";
        const key =
          reason === CAPTURE_DENIED ? "video.auto.denied"
          : reason === CAPTURE_STALLED ? "video.auto.stalled"
          : reason === CAPTURE_LAGGED ? "video.auto.lagged"
          : reason === AUTO_NOT_READY ? "video.auto.notReady"
          : reason === AUTO_TOO_LONG ? "video.fileTooLong"
          : "video.auto.failed";
        setMessage({ tone: "error", text: t(key) });
      }
    } finally {
      setAutoProgress(null);
      autoAbort.current = null;
    }
  };

  useEffect(() => () => autoAbort.current?.abort(), []);

  const flaggedCount = useMemo(() => session.moves.filter(isFlagged).length, [session.moves]);
  const goToNextFlagged = () => {
    const index = nextFlaggedIndex(session.moves, (selected ?? 0) - 1);
    if (index === null) return;
    player.current?.seekMs(session.moves[index].endMs);
    setSelected(index + 1);
  };

  const addMoves = (moves: readonly string[]) => {
    if (!moves.length) return;
    dispatch({ type: "addMoves", moves, ms: now() });
  };
  const commitText = () => {
    if (parsed.invalid.length) return;
    addMoves(parsed.moves);
    setMoveText("");
  };
  const onMoveKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      commitText();
    }
  };

  // Chưa chọn nước nào thì lưới màu chạy theo video: hiện trạng thái sau các nước đã xảy ra tới thời điểm đang xem.
  const followsVideo = selected === null && (videoUrl !== null || youtubeId !== null) && session.moves.length > 0;
  const videoIndex = followsVideo ? session.moves.filter(item => item.endMs <= timeMs).length : null;
  const shownIndex = selected ?? videoIndex ?? session.moves.length;
  const shownState = view.states[Math.min(shownIndex, view.states.length - 1)];

  const save = () => {
    if (!entry) return;
    const stored = addSolveHistory(entry);
    setSaved(stored);
    setAnalysis(stored);
    setMessage({ tone: "ok", text: t("video.saved") });
  };
  const reset = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    dispatch({ type: "load", session: EMPTY_SESSION });
    setOrientationText(EMPTY_SESSION.inspection);
    setMoveText("");
    setConfirmReset(false);
    setMessage(null);
  };
  const copyShareLink = async () => {
    const link = `${window.location.origin}${window.location.pathname}${encodeShareHash(session)}`;
    try {
      await navigator.clipboard.writeText(link);
      setMessage({ tone: "ok", text: t("video.shareCopied") });
    } catch {
      setMessage({ tone: "error", text: t("video.shareFailed") });
    }
  };
  const exportJson = () =>
    downloadFile("cfop-video-session.json", "application/json", JSON.stringify({ schema: EXPORT_SCHEMA, version: 1, session }, null, 2));
  const importJson = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const payload = JSON.parse(await file.text()) as { schema?: string; session?: unknown };
      if (payload.schema !== EXPORT_SCHEMA) throw new Error("schema");
      const loaded = manualSessionSchema.parse(payload.session);
      dispatch({ type: "load", session: loaded });
      setOrientationText(loaded.inspection);
      setMessage(null);
    } catch {
      setMessage({ tone: "error", text: t("video.importFailed") });
    }
  };

  const mark = (ms: number | null) => (ms === null ? t("video.markNone") : formatSolveTime(ms));
  const tps = entry && entry.elapsedMs > 0 ? ((entry.moves ?? 0) / (entry.elapsedMs / 1000)).toFixed(2) : "0";

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6">
      <div className="mb-4">
        <TimerResultsTabs active="video" />
      </div>
      <PageHeader title={t("video.title")} description={t("video.description")} />
      <p className="mb-4 text-sm text-muted">{t("video.privacy")}</p>
      {draft?.videoName && !videoUrl && !youtubeId ? <p className="mb-4 text-sm text-muted">{t("video.draftVideo", { name: draft.videoName })}</p> : null}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="space-y-4">
          <SectionCard title={t("video.step.video")}>
            <div className="space-y-3 px-4 pb-4 sm:px-6">
              <div className="flex flex-wrap items-center gap-2">
                <label className={`${buttonClass("primary", "md")} cursor-pointer`}>
                  <FileUp className="h-4 w-4" aria-hidden />
                  {t("video.pickFile")}
                  <input type="file" accept="video/*" className="sr-only" data-testid="video-file" onChange={onFile} />
                </label>
                {videoUrl || youtubeId ? (
                  <Button type="button" variant="soft" onClick={removeVideo}>
                    <X className="h-4 w-4" aria-hidden />
                    {t("video.removeVideo")}
                  </Button>
                ) : null}
                <span className="text-sm text-muted">{t("video.fileHint")}</span>
              </div>
              <RecorderPanel onRecorded={onRecorded} />
              <div className="space-y-1">
                <label className="block text-sm font-medium" htmlFor="video-youtube">
                  {t("video.youtube")}
                </label>
                <div className="flex gap-2">
                  <Input
                    id="video-youtube"
                    value={youtubeText}
                    placeholder="https://www.youtube.com/watch?v=…"
                    aria-invalid={youtubeInvalid}
                    onChange={event => setYoutubeText(event.target.value)}
                    onKeyDown={event => event.key === "Enter" && openYoutube()}
                  />
                  <Button type="button" variant="soft" onClick={openYoutube}>
                    {t("video.youtubeOpen")}
                  </Button>
                </div>
                {youtubeInvalid ? <p role="alert" className="text-sm text-danger">{t("video.youtubeInvalid")}</p> : null}
                <p className="text-xs text-muted">{t("video.youtubeNote")}</p>
              </div>
              {videoError ? (
                <p role="alert" className="text-sm text-danger">
                  {t(videoError === "long" ? "video.fileTooLong" : videoError === "youtube" ? "video.youtubeFailed" : "video.cannotPlay")}
                </p>
              ) : null}
              {youtubeId ? (
                <YouTubePlayer ref={player} videoId={youtubeId} fps={fps} onFpsChange={setFps} onTime={setTimeMs} onError={setVideoError} />
              ) : videoUrl ? (
                <VideoPlayer ref={player} src={videoUrl} fps={fps} onFpsChange={setFps} onTime={setTimeMs} onError={setVideoError} />
              ) : (
                <EmptyState title={t("video.noVideo")} />
              )}
              {videoUrl || (youtubeId && captureSupported()) ? (
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button type="button" variant="primary" disabled={autoProgress !== null} onClick={runAutoRead} data-testid="video-auto-read">
                      {autoProgress === null ? t("video.auto.button") : t("video.auto.running", { percent: Math.round(autoProgress * 100) })}
                    </Button>
                    {autoProgress !== null ? (
                      <Button type="button" variant="soft" onClick={() => autoAbort.current?.abort()}>
                        {t("video.auto.cancel")}
                      </Button>
                    ) : null}
                  </div>
                  <p className="text-xs text-muted">{t(youtubeId ? "video.auto.youtubeHint" : "video.auto.hint")}</p>
                </div>
              ) : null}
              <p className="text-sm tabular-nums text-muted">{t("video.time", { time: formatSolveTime(timeMs) })}</p>
            </div>
          </SectionCard>

          <SectionCard title={t("video.step.marks")}>
            <div className="flex flex-wrap items-center gap-2 px-4 pb-4 sm:px-6">
              <Button type="button" variant="soft" onClick={() => dispatch({ type: "markStart", ms: now() })}>
                {t("video.markStart")}
              </Button>
              <Button type="button" variant="soft" onClick={() => dispatch({ type: "markEnd", ms: now() })}>
                {t("video.markEnd")}
              </Button>
              <span className="text-sm tabular-nums">{t("video.markStartAt", { time: mark(session.startMs) })}</span>
              <span className="text-sm tabular-nums">{t("video.markEndAt", { time: mark(session.endMs) })}</span>
            </div>
          </SectionCard>
        </div>

        <div className="space-y-4">
          <SectionCard title={t("video.step.scramble")}>
            <div className="space-y-3 px-4 pb-4 sm:px-6">
              <label className="block text-sm font-medium" htmlFor="video-scramble">
                {t("video.scramble")}
              </label>
              <Input
                id="video-scramble"
                value={session.scramble}
                placeholder={t("video.scramblePlaceholder")}
                onChange={event => dispatch({ type: "setScramble", scramble: event.target.value })}
              />
              <Button type="button" size="sm" variant="soft" onClick={() => setHistoryOpen(open => !open)} aria-expanded={historyOpen}>
                {t("video.pickFromHistory")}
              </Button>
              {historyOpen ? (
                historyScrambles.length ? (
                  <ul className="max-h-40 space-y-1 overflow-auto">
                    {historyScrambles.map(item => (
                      <li key={item.id}>
                        <button
                          type="button"
                          className="w-full rounded-field bg-surface-2 px-3 py-1.5 text-left text-xs hover:bg-surface-3"
                          onClick={() => {
                            dispatch({ type: "setScramble", scramble: item.input });
                            setHistoryOpen(false);
                          }}
                        >
                          {item.input}
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-muted">{t("video.historyEmpty")}</p>
                )
              ) : null}
              {issues.includes("scrambleMissing") ? <p className="text-sm text-muted">{t("video.scrambleMissing")}</p> : null}
              {issues.includes("scrambleUnsupported") ? <p role="alert" className="text-sm text-danger">{t("video.scrambleUnsupported")}</p> : null}
              <label className="block text-sm font-medium" htmlFor="video-orientation">
                {t("video.orientation")}
              </label>
              <Input
                id="video-orientation"
                value={orientationText}
                aria-invalid={!orientationValid}
                onChange={event => {
                  setOrientationText(event.target.value);
                  const normalized = event.target.value.trim().replace(/\s+/g, " ");
                  if (ORIENTATION_PATTERN.test(normalized)) dispatch({ type: "setInspection", inspection: normalized });
                }}
                className="max-w-32"
              />
              {orientationValid ? null : <p role="alert" className="text-sm text-danger">{t("video.orientationInvalid")}</p>}
              <p className="text-xs text-muted">{t("video.orientationHint")}</p>
            </div>
          </SectionCard>

          <SectionCard title={t("video.state")}>
            <div className="space-y-2 px-4 pb-4 sm:px-6">
              {shownState ? <CubeNet state={toStudioColors(shownState)} compact /> : null}
              <p className="text-xs text-muted">
                {shownIndex === 0 ? t("video.stateStart") : t("video.stateAt", { index: Math.min(shownIndex, session.moves.length) })}
              </p>
              {session.moves.length && view.scrambleValid ? (
                <p className={view.solved ? "text-sm font-medium text-success" : "text-sm text-muted"}>
                  {t(view.solved ? "video.solved" : "video.notSolved")}
                </p>
              ) : null}
            </div>
          </SectionCard>
        </div>
      </div>

      <SectionCard title={t("video.step.moves")} className="mt-4">
        <div className="grid gap-4 px-4 pb-4 sm:px-6 lg:grid-cols-2">
          <div className="space-y-3">
            <label className="block text-sm font-medium" htmlFor="video-moves">
              {t("video.moveInput")}
            </label>
            <div className="flex gap-2">
              <Input
                id="video-moves"
                value={moveText}
                placeholder={t("video.moveInputPlaceholder")}
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                onChange={event => setMoveText(event.target.value)}
                onKeyDown={onMoveKey}
              />
              <Button type="button" variant="primary" disabled={!parsed.moves.length || parsed.invalid.length > 0} onClick={commitText}>
                {t("video.add")}
              </Button>
            </div>
            {parsed.invalid.length ? <p role="alert" className="text-sm text-danger">{t("video.invalidMoves", { moves: parsed.invalid.join(" ") })}</p> : null}
            <MovePad onMove={move => addMoves([move])} />
            <div className="flex gap-2">
              <Button type="button" size="sm" variant="soft" disabled={!session.moves.length} onClick={() => dispatch({ type: "removeLast" })}>
                <Undo2 className="h-4 w-4" aria-hidden />
                {t("video.undoMove")}
              </Button>
              <Button type="button" size="sm" variant="soft" disabled={!session.moves.length} onClick={() => dispatch({ type: "clearMoves" })}>
                <Trash2 className="h-4 w-4" aria-hidden />
                {t("video.clearMoves")}
              </Button>
            </div>
          </div>
          <div>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold">{t("video.moveList", { count: session.moves.length })}</h3>
              {flaggedCount ? (
                <Button type="button" size="sm" variant="soft" onClick={goToNextFlagged} data-testid="video-next-flagged">
                  {t("video.nextFlagged", { count: flaggedCount })}
                </Button>
              ) : null}
            </div>
            {session.moves.length ? (
              <ol className="max-h-80 space-y-1 overflow-auto" data-testid="video-move-list">
                {session.moves.map((item, index) => (
                  <li key={`${index}-${item.move}-${item.endMs}`} className={`flex items-center gap-2 rounded-field px-2 py-1 ${selected === index + 1 ? "bg-surface-3" : "bg-surface-2"} ${isFlagged(item) ? "border-l-2 border-warning" : ""}`} title={isFlagged(item) ? t("video.flagged") : undefined} data-flagged={isFlagged(item) || undefined}>
                    <span className="w-6 text-right text-xs tabular-nums text-muted">{index + 1}</span>
                    <Input
                      aria-label={t("video.editMove", { index: index + 1 })}
                      defaultValue={item.move}
                      className="!w-16 !px-2 !py-1"
                      onFocus={() => setSelected(index + 1)}
                      onBlur={event => {
                        const next = parseMoveInput(event.target.value);
                        if (next.moves.length === 1 && !next.invalid.length) dispatch({ type: "editMove", index, move: next.moves[0] });
                        else event.target.value = item.move;
                      }}
                    />
                    <button
                      type="button"
                      className="rounded-field px-2 py-1 text-xs tabular-nums hover:bg-surface-3"
                      aria-label={t("video.seek", { time: formatSolveTime(item.endMs) })}
                      onClick={() => {
                        player.current?.seekMs(item.endMs);
                        setSelected(index + 1);
                      }}
                    >
                      {formatSolveTime(item.endMs)}
                    </button>
                    <Button
                      type="button"
                      size="xs"
                      variant="ghost"
                      className="ml-auto"
                      aria-label={t("video.removeMove", { index: index + 1 })}
                      onClick={() => {
                        dispatch({ type: "removeMove", index });
                        setSelected(null);
                      }}
                    >
                      <X className="h-3.5 w-3.5" aria-hidden />
                    </Button>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-muted">{t("video.moveListEmpty")}</p>
            )}
          </div>
        </div>
      </SectionCard>

      <SectionCard className="mt-4">
        <div className="space-y-3 p-4 sm:px-6">
          <ul className="space-y-1 text-sm">
            {issues
              .filter(issue => issue !== "scrambleMissing" && issue !== "scrambleUnsupported" && issue !== "notSolved")
              .map(issue => (
                <li key={issue} className={BLOCKING_ISSUES.has(issue) ? "text-muted" : "text-warning"}>
                  {t(`video.issue.${issue}`)}
                </li>
              ))}
          </ul>
          {entry ? (
            <div className="space-y-1" data-testid="video-result">
              <p className="text-sm font-medium tabular-nums">
                {t("video.result", { time: formatSolveTime(entry.elapsedMs), moves: entry.moves ?? 0, tps })}
              </p>
              {entry.phaseSplits?.length ? (
                <p className="text-xs tabular-nums text-muted">
                  {t("video.splits")}: {entry.phaseSplits.map(split => `${split.phase} ${formatSolveTime(split.elapsedMs)}`).join(" · ")}
                </p>
              ) : null}
            </div>
          ) : (
            <p className="text-sm text-muted">{t("video.saveBlocked")}</p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="primary" disabled={!entry || saved !== null} onClick={save}>
              {t("video.save")}
            </Button>
            {saved ? (
              <>
                <Button type="button" variant="soft" onClick={() => setAnalysis(saved)}>
                  {t("video.openAnalysis")}
                </Button>
                <Link href="/history" className={buttonClass("soft", "md")}>
                  {t("nav.history")}
                </Link>
              </>
            ) : null}
            <Button type="button" variant="soft" disabled={!session.moves.length} onClick={copyShareLink} data-testid="video-share">
              {t("video.share")}
            </Button>
            <Button type="button" variant="soft" onClick={exportJson}>
              <Download className="h-4 w-4" aria-hidden />
              {t("video.exportJson")}
            </Button>
            <label className={`${buttonClass("soft", "md")} cursor-pointer`}>
              <FileUp className="h-4 w-4" aria-hidden />
              {t("video.importJson")}
              <input type="file" accept="application/json,.json" className="sr-only" onChange={importJson} />
            </label>
            <Button type="button" variant={confirmReset ? "danger" : "ghost"} onClick={reset} onBlur={() => setConfirmReset(false)}>
              {t(confirmReset ? "video.resetConfirm" : "video.reset")}
            </Button>
          </div>
          {message ? (
            <p role={message.tone === "error" ? "alert" : "status"} className={message.tone === "error" ? "text-sm text-danger" : "text-sm text-success"}>
              {message.text}
            </p>
          ) : null}
          <p className="text-xs text-muted">{t("video.draftNote")}</p>
        </div>
      </SectionCard>
      <SolveAnalysisDialog entry={analysis} onClose={() => setAnalysis(null)} />
    </div>
  );
}
