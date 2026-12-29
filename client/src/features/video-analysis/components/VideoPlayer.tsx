import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { PlayerControls } from "./PlayerControls";

export type VideoPlayerHandle = {
  /** Thời điểm hiện tại của video, tính bằng mili giây. */
  currentMs: () => number;
  seekMs: (ms: number) => void;
  /** Độ dài video, mili giây (0 nếu chưa biết). */
  durationMs?: () => number;
  /** Phần tử chứa trình phát để ghi lại (Element Capture). */
  captureElement?: () => HTMLElement | null;
  /** Phát từ đầu ở tốc độ 1× (dùng khi ghi lại để đọc tự động). */
  playFromStart?: () => void;
  pause?: () => void;
};

export const MAX_VIDEO_SECONDS = 60;

/** Phát video cục bộ với tốc độ chậm và bước từng khung hình; cha lấy thời điểm qua `ref`. */
export const VideoPlayer = forwardRef<
  VideoPlayerHandle,
  { src: string; fps: number; onFpsChange: (fps: number) => void; onTime: (ms: number) => void; onError: (reason: "play" | "long") => void }
>(function VideoPlayer({ src, fps, onFpsChange, onTime, onError }, ref) {
  const { t } = useLanguage();
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<number>(1);

  const report = useCallback(() => {
    const video = videoRef.current;
    if (video) onTime(Math.round(video.currentTime * 1000));
  }, [onTime]);

  useImperativeHandle(
    ref,
    () => ({
      currentMs: () => Math.round((videoRef.current?.currentTime ?? 0) * 1000),
      durationMs: () => Math.round((videoRef.current?.duration || 0) * 1000),
      seekMs: ms => {
        const video = videoRef.current;
        if (!video) return;
        video.pause();
        video.currentTime = Math.max(0, ms / 1000);
      },
    }),
    []
  );

  useEffect(() => {
    if (videoRef.current) videoRef.current.playbackRate = speed;
  }, [speed, src]);

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const tick = () => {
      report();
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, report]);

  const toggle = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) void video.play().catch(() => onError("play"));
    else video.pause();
  };

  const step = (direction: 1 | -1) => {
    const video = videoRef.current;
    if (!video) return;
    video.pause();
    video.currentTime = Math.min(video.duration || Infinity, Math.max(0, video.currentTime + direction / fps));
  };

  return (
    <div className="space-y-3">
      <video
        ref={videoRef}
        src={src}
        aria-label={t("video.player")}
        controls
        playsInline
        preload="auto"
        className="max-h-[60vh] w-full rounded-card bg-surface-2 max-sm:max-h-[36dvh] short:max-h-[42dvh]"
        onPlay={() => setPlaying(true)}
        onPause={() => {
          setPlaying(false);
          report();
        }}
        onSeeked={report}
        onTimeUpdate={report}
        onError={() => onError("play")}
        onLoadedMetadata={event => {
          const video = event.currentTarget;
          video.playbackRate = speed;
          report();
          // WebM do MediaRecorder tạo ra không có thời lượng (Infinity): tua tới cuối một lần để trình duyệt tính ra.
          if (!Number.isFinite(video.duration)) {
            video.addEventListener(
              "timeupdate",
              () => {
                video.currentTime = 0;
              },
              { once: true }
            );
            video.currentTime = 1e101;
          }
        }}
        onDurationChange={event => {
          const { duration } = event.currentTarget;
          if (Number.isFinite(duration) && duration > MAX_VIDEO_SECONDS + 0.5) onError("long");
        }}
      />
      <PlayerControls playing={playing} onToggle={toggle} onStep={step} speed={speed} onSpeed={setSpeed} fps={fps} onFpsChange={onFpsChange} />
    </div>
  );
});
