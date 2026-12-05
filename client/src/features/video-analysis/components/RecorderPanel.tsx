import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Camera, Square } from "@/components/ui/Icon";
import { Checkbox } from "@/components/ui/Checkbox";
import { useLanguage } from "@/contexts/LanguageContext";
import { frameProblems, meanLuma, pickRecorderMime, type FrameProblem } from "../lib/frameCheck";
import { MAX_VIDEO_SECONDS } from "./VideoPlayer";

type Phase = "idle" | "preview" | "recording";

/**
 * Quay video bằng camera ngay trong trình duyệt: xem trước, bước kiểm khung hình (độ sáng, độ phân giải, fps, khối nằm trọn khung)
 * rồi quay tối đa 60 giây. Video chỉ nằm trong bộ nhớ trình duyệt và được đưa cho trình phát, không gửi đi đâu.
 */
export function RecorderPanel({ onRecorded }: { onRecorded: (blob: Blob, name: string) => void }) {
  const { t } = useLanguage();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const unmounted = useRef(false);
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<"unsupported" | "denied" | null>(null);
  const [problems, setProblems] = useState<FrameProblem[]>([]);
  const [confirmed, setConfirmed] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [summary, setSummary] = useState("");

  const stopStream = useCallback(() => {
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
  }, []);

  useEffect(
    () => () => {
      unmounted.current = true;
      if (recorderRef.current?.state === "recording") recorderRef.current.stop();
      stopStream();
    },
    [stopStream]
  );

  const open = async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("unsupported");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment", width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 60 } },
        audio: false,
      });
      streamRef.current = stream;
      setConfirmed(false);
      setProblems(["noSignal"]);
      setPhase("preview");
    } catch {
      setError("denied");
    }
  };

  useEffect(() => {
    const video = videoRef.current;
    if (phase === "idle" || !video || !streamRef.current) return;
    video.srcObject = streamRef.current;
    void video.play().catch(() => undefined);
  }, [phase]);

  useEffect(() => {
    if (phase !== "preview") return;
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 36;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    const timer = window.setInterval(() => {
      const video = videoRef.current;
      const track = streamRef.current?.getVideoTracks()[0];
      if (!video || !track || !context) return;
      let luma: number | null = null;
      if (video.readyState >= 2) {
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        luma = meanLuma(context.getImageData(0, 0, canvas.width, canvas.height).data);
      }
      const settings = track.getSettings();
      setProblems(frameProblems(settings, luma));
      setSummary(`${settings.width ?? "?"}×${settings.height ?? "?"} · ${Math.round(settings.frameRate ?? 0)} fps`);
    }, 500);
    return () => window.clearInterval(timer);
  }, [phase]);

  const cancel = () => {
    stopStream();
    setPhase("idle");
  };

  const start = () => {
    const stream = streamRef.current;
    if (!stream) return;
    const mimeType = pickRecorderMime(mime => MediaRecorder.isTypeSupported(mime));
    const recorder = new MediaRecorder(stream, { ...(mimeType ? { mimeType } : {}), videoBitsPerSecond: 8_000_000 });
    const chunks: Blob[] = [];
    recorder.ondataavailable = event => event.data.size && chunks.push(event.data);
    recorder.onstop = () => {
      window.clearInterval(timer);
      const type = recorder.mimeType || mimeType || "video/webm";
      stopStream();
      if (unmounted.current) return;
      setPhase("idle");
      onRecorded(new Blob(chunks, { type }), `${t("video.recordedName")}.${type.includes("mp4") ? "mp4" : "webm"}`);
    };
    const startedAt = Date.now();
    setElapsed(0);
    const timer = window.setInterval(() => {
      const seconds = (Date.now() - startedAt) / 1000;
      setElapsed(seconds);
      if (seconds >= MAX_VIDEO_SECONDS && recorder.state === "recording") recorder.stop();
    }, 200);
    recorderRef.current = recorder;
    recorder.start(1000);
    setPhase("recording");
  };

  const stop = () => {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
  };

  if (phase === "idle") {
    return (
      <div className="space-y-2">
        <Button type="button" variant="soft" onClick={open}>
          <Camera className="h-4 w-4" aria-hidden />
          {t("video.record")}
        </Button>
        {error ? (
          <p role="alert" className="text-sm text-danger">
            {t(error === "denied" ? "video.recordDenied" : "video.recordUnsupported")}
          </p>
        ) : null}
      </div>
    );
  }

  const blocking = problems.includes("noSignal") || problems.includes("dark");
  return (
    <div className="space-y-3" data-testid="recorder">
      <div className="relative">
        <video ref={videoRef} muted playsInline className="max-h-[60vh] w-full rounded-card bg-surface-2" aria-label={t("video.recordPreview")} />
        <div aria-hidden className="pointer-events-none absolute inset-[12%] rounded-card bg-primary/10" />
      </div>
      {phase === "preview" ? (
        <>
          <p className="text-sm text-muted">{t("video.frameCheckIntro")}</p>
          <p className="text-xs tabular-nums text-muted">{summary}</p>
          <ul className="space-y-1 text-sm">
            {problems.map(problem => (
              <li key={problem} className={problem === "dark" || problem === "noSignal" ? "text-danger" : "text-warning"}>
                {t(`video.frame.${problem}`)}
              </li>
            ))}
          </ul>
          <Checkbox checked={confirmed} onChange={setConfirmed} label={t("video.frameCheckConfirm")} />
          <div className="flex gap-2">
            <Button type="button" variant="primary" disabled={!confirmed || blocking} onClick={start}>
              {t("video.recordStart")}
            </Button>
            <Button type="button" variant="ghost" onClick={cancel}>
              {t("video.recordCancel")}
            </Button>
          </div>
        </>
      ) : (
        <div className="flex items-center gap-3">
          <Button type="button" variant="danger" onClick={stop}>
            <Square className="h-4 w-4" aria-hidden />
            {t("video.recordStop")}
          </Button>
          <span role="timer" className="text-sm tabular-nums">
            {elapsed.toFixed(1)}s / {MAX_VIDEO_SECONDS}s
          </span>
        </div>
      )}
    </div>
  );
}
