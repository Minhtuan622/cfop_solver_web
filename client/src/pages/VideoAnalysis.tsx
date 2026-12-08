import { useCallback, useEffect, useMemo, useReducer, useRef, useState, type ChangeEvent } from "react";
import { Link } from "wouter";
import { invertAlgorithm } from "@/lib/fastCube";
import { TimerResultsTabs } from "@/components/common/TimerResultsTabs";
import { Button, buttonClass } from "@/components/ui/Button";
import { Dropdown, DropdownItem, MENU_ITEM_CLASS } from "@/components/ui/Dropdown";
import { Download, FileUp, Link2, MoreHorizontal, Pencil, RotateCcw } from "@/components/ui/Icon";
import { PageSplit, pageContainerClass } from "@/components/ui/StudioUI";
import { useLanguage } from "@/contexts/LanguageContext";
import {
  ChooseVideo,
  clearVideoDraft,
  decodeShareHash,
  detectFps,
  EMPTY_SESSION,
  encodeShareHash,
  groupMovesByPhase,
  isEmptyDraft,
  isFlagged,
  manualSessionSchema,
  ManualEditor,
  MAX_VIDEO_SECONDS,
  nextFlaggedIndex,
  probeDurationMs,
  readVideoDraft,
  RecorderPanel,
  sessionReducer,
  sessionToHistoryEntry,
  SolveResult,
  VideoPlayer,
  writeVideoDraft,
  YouTubePlayer,
  type SessionAction,
  type VideoPlayerHandle,
} from "@/features/video-analysis";
import { SolveAnalysisDialog } from "@/features/timer";
import { autoReadVideo } from "@/features/video-analysis/engine/autoRead";
import { CAPTURE_DENIED, CAPTURE_LAGGED, CAPTURE_STALLED, captureReadVideo, captureSupported } from "@/features/video-analysis/engine/captureRead";
import { downloadFile } from "@/lib/browserDownload";
import { addSolveHistory, formatSolveTime, type SolveHistoryEntry } from "@/lib/solveHistory";

const EXPORT_SCHEMA = "cfop-video-session";
const AUTO_NOT_READY = "auto-not-ready";
const AUTO_TOO_LONG = "auto-too-long";

type Source = { kind: "file"; url: string; blob: Blob; name: string } | { kind: "youtube"; id: string };

/**
 * Ba trạng thái, mỗi lúc một cái: chọn video → đang đọc → kết quả. Đầu vào chỉ là video (file, link YouTube hoặc quay trực tiếp);
 * engine tự suy ra scramble và hướng cầm, nên không có ô nhập nào ngoài việc chọn video.
 */
export default function VideoAnalysis() {
  const { t } = useLanguage();
  const player = useRef<VideoPlayerHandle>(null);
  const importInput = useRef<HTMLInputElement>(null);
  const [draft] = useState(() => readVideoDraft());
  const [shared] = useState(() => decodeShareHash(window.location.hash));
  useEffect(() => {
    // Đã nạp phiên từ link thì bỏ phần `#s=…` để tải lại trang không đè lên bản đang sửa.
    if (shared) window.history.replaceState(null, "", window.location.pathname + window.location.search);
  }, [shared]);
  const [session, rawDispatch] = useReducer(sessionReducer, shared ?? draft?.session ?? EMPTY_SESSION);
  const [source, setSource] = useState<Source | null>(null);
  const [recording, setRecording] = useState(false);
  const [videoError, setVideoError] = useState<"play" | "long" | "youtube" | null>(null);
  const [fps, setFps] = useState(30);
  const [timeMs, setTimeMs] = useState(0);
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

  /** Mọi thay đổi phiên làm kết quả đã lưu hết còn đúng. */
  const dispatch = useCallback((action: SessionAction) => {
    rawDispatch(action);
    setSaved(null);
    if (action.type !== "markStart" && action.type !== "markEnd") setSelected(null);
  }, []);

  useEffect(() => () => {
    if (source?.kind === "file") URL.revokeObjectURL(source.url);
  }, [source]);
  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => {
    const next = { videoName: undefined, session };
    if (isEmptyDraft(next)) clearVideoDraft();
    else writeVideoDraft(next);
  }, [session]);

  useEffect(() => {
    // Nhập tay không có scramble: coi lời giải là đúng, scramble là nghịch đảo của nó, mốc là nước đầu và nước cuối.
    if (!manual || !session.moves.length) return;
    try {
      const scramble = invertAlgorithm(session.moves.map(item => item.move).join(" "));
      const startMs = session.moves[0].startMs;
      const endMs = session.moves[session.moves.length - 1].endMs;
      if (scramble !== session.scramble || startMs !== session.startMs || endMs !== session.endMs || session.inspection !== "")
        rawDispatch({ type: "load", session: { ...session, scramble, inspection: "", startMs, endMs } });
    } catch {
      // nước chưa hợp lệ: giữ nguyên, nút Lưu sẽ bị khoá
    }
  }, [manual, session]);

  const reading = progress !== null;
  const hasResult = session.moves.length > 0;
  const entry = useMemo(() => (hasResult ? sessionToHistoryEntry(session) : null), [hasResult, session]);
  const flaggedCount = useMemo(() => session.moves.filter(isFlagged).length, [session.moves]);
  const durationMs = Math.max(0, (session.endMs ?? 0) - (session.startMs ?? 0));
  const groups = useMemo(() => groupMovesByPhase(session.moves, session.startMs ?? 0, entry?.phaseSplits), [session.moves, session.startMs, entry]);
  const now = useCallback(() => player.current?.currentMs() ?? timeMs, [timeMs]);

  const read = async (target: Source) => {
    if (abort.current) return;
    const controller = new AbortController();
    abort.current = controller;
    setProgress(0);
    setMessage(null);
    skipToManual.current = false;
    try {
      let result;
      const common = { signal: controller.signal, onProgress: (done: number, total: number) => setProgress(done / total) };
      if (target.kind === "file") {
        const [length, detected] = await Promise.all([probeDurationMs(target.blob), detectFps(target.blob)]);
        if (length > MAX_VIDEO_SECONDS * 1000 + 500) throw new Error(AUTO_TOO_LONG);
        if (length <= 0) throw new Error("video");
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
      if (result.failure || !result.moves.length) {
        setMessage({ tone: "error", text: t(result.failure === "no-cube" ? "video.error.noCube" : result.failure === "no-solved-end" ? "video.error.noSolved" : "video.auto.empty") });
        if (target.kind === "file") setManual(true);
        return;
      }
      dispatch({
        type: "load",
        session: { scramble: result.scramble ?? "", inspection: "", startMs: result.moves[0].startMs, endMs: result.moves[result.moves.length - 1].endMs, moves: result.moves },
      });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        const reason = error instanceof Error ? error.message : "";
        const key =
          reason === CAPTURE_DENIED ? "video.auto.denied"
          : reason === CAPTURE_STALLED ? "video.auto.stalled"
          : reason === CAPTURE_LAGGED ? "video.auto.lagged"
          : reason === AUTO_NOT_READY ? "video.auto.notReady"
          : reason === AUTO_TOO_LONG ? "video.fileTooLong"
          : "video.auto.failed";
        setMessage({ tone: "error", text: t(key) });
        if (target.kind === "file") setManual(true);
      } else if (target.kind === "file") {
        if (skipToManual.current) setManual(true);
        else setSource(null);
      }
    } finally {
      setProgress(null);
      abort.current = null;
    }
  };

  const useBlob = (blob: Blob, name: string) => {
    setVideoError(null);
    setTimeMs(0);
    const next: Source = { kind: "file", url: URL.createObjectURL(blob), blob, name };
    setSource(next);
    void read(next);
  };
  const useYoutube = (id: string) => {
    setVideoError(null);
    setTimeMs(0);
    setSource({ kind: "youtube", id });
  };

  const startOver = () => {
    abort.current?.abort();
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
  };
  const selectMove = (index: number) => {
    player.current?.seekMs(session.moves[index].endMs);
    setSelected(index + 1);
  };

  const save = () => {
    if (!entry) return;
    const stored = addSolveHistory(entry);
    setSaved(stored);
    setAnalysis(stored);
    setMessage({ tone: "ok", text: t("video.saved") });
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
  const exportJson = () => downloadFile("cfop-video-session.json", "application/json", JSON.stringify({ schema: EXPORT_SCHEMA, version: 1, session }, null, 2));
  const importJson = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const payload = JSON.parse(await file.text()) as { schema?: string; session?: unknown };
      if (payload.schema !== EXPORT_SCHEMA) throw new Error("schema");
      dispatch({ type: "load", session: manualSessionSchema.parse(payload.session) });
      setMessage(null);
    } catch {
      setMessage({ tone: "error", text: t("video.importFailed") });
    }
  };

  const youtubeId = source?.kind === "youtube" ? source.id : null;
  const showFilePlayer = source?.kind === "file" && (hasResult || manual) && !reading;
  const playerNode = youtubeId ? (
    <YouTubePlayer ref={player} videoId={youtubeId} fps={fps} onFpsChange={setFps} onTime={setTimeMs} onError={setVideoError} />
  ) : showFilePlayer ? (
    <VideoPlayer ref={player} src={source.url} fps={fps} onFpsChange={setFps} onTime={setTimeMs} onError={setVideoError} />
  ) : null;

  return (
    <div className={pageContainerClass("wide")}>
      <div className="mb-4">
        <TimerResultsTabs active="video" />
      </div>
      <PageSplit title={t("video.title")} description={t("video.description")}>
      <div className="space-y-4">
        {playerNode}
        {videoError ? (
          <p role="alert" className="text-sm text-danger">
            {t(videoError === "long" ? "video.fileTooLong" : videoError === "youtube" ? "video.youtubeFailed" : "video.cannotPlay")}
          </p>
        ) : null}

        {reading ? (
          <div className="space-y-3 rounded-card bg-surface-2 px-6 py-10 text-center" data-testid="video-reading">
            <h2 className="text-lg font-semibold">{t("video.reading.title")}</h2>
            <div className="mx-auto h-2 max-w-sm overflow-hidden rounded-full bg-surface-3" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round((progress ?? 0) * 100)}>
              <div className="h-full bg-primary transition-[width]" style={{ width: `${Math.round((progress ?? 0) * 100)}%` }} />
            </div>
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
            {manual && !hasResult ? <p className="text-sm text-muted">{t("video.manual.hint")}</p> : null}
            {hasResult ? <SolveResult timeMs={entry?.elapsedMs ?? durationMs} moveCount={entry?.moves ?? session.moves.length} groups={groups} selected={selected} flaggedCount={flaggedCount} onSelect={selectMove} onNextFlagged={goToNextFlagged} /> : null}
            {hasResult && !entry ? <p className="text-sm text-muted">{t("video.result.cannotSave")}</p> : null}
            <div className="flex flex-wrap items-center gap-2">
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
              <Dropdown
                id="video-menu"
                label={t("video.menu")}
                variant="nav"
                showChevron={false}
                openOnHover={false}
                className="ml-auto"
                buttonClassName="size-9 px-0 py-0 coarse:size-11"
                button={<MoreHorizontal className="text-base" aria-hidden="true" />}
              >
                <DropdownItem className={MENU_ITEM_CLASS} onSelect={() => setEditing(open => !open)}>
                  <Pencil className="text-base" aria-hidden="true" />
                  {t(editing ? "video.menu.editDone" : "video.menu.edit")}
                </DropdownItem>
                <DropdownItem className={MENU_ITEM_CLASS} onSelect={copyShareLink} data-testid="video-share">
                  <Link2 className="text-base" aria-hidden="true" />
                  {t("video.share")}
                </DropdownItem>
                <DropdownItem className={MENU_ITEM_CLASS} onSelect={exportJson}>
                  <Download className="text-base" aria-hidden="true" />
                  {t("video.exportJson")}
                </DropdownItem>
                <DropdownItem className={MENU_ITEM_CLASS} onSelect={() => importInput.current?.click()}>
                  <FileUp className="text-base" aria-hidden="true" />
                  {t("video.importJson")}
                </DropdownItem>
                <DropdownItem className={MENU_ITEM_CLASS} onSelect={startOver}>
                  <RotateCcw className="text-base" aria-hidden="true" />
                  {t("video.menu.another")}
                </DropdownItem>
              </Dropdown>
            </div>
            {editing || manual ? <ManualEditor moves={session.moves} dispatch={dispatch} nowMs={now} onSelect={setSelected} /> : null}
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
      </PageSplit>
      <input ref={importInput} type="file" accept="application/json,.json" className="sr-only" onChange={importJson} />
      <SolveAnalysisDialog entry={analysis} onClose={() => setAnalysis(null)} />
    </div>
  );
}
