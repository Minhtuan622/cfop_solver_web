import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Pause, Play, SkipEnd, SkipStart } from "@/components/ui/Icon";
import { useLanguage } from "@/contexts/LanguageContext";
import { cn } from "@/lib/utils";

export type VideoPlayerHandle = {
  /** Thời điểm hiện tại của video, tính bằng mili giây. */
  currentMs: () => number;
  seekMs: (ms: number) => void;
};

export const PLAYBACK_SPEEDS = [0.25, 0.5, 1, 2] as const;
export const FPS_CHOICES = [30, 60] as const;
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
        className="max-h-[60vh] w-full rounded-card bg-surface-2"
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
          if (video.duration > MAX_VIDEO_SECONDS + 0.5) onError("long");
        }}
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="soft" size="sm" aria-label={t("video.stepBack")} onClick={() => step(-1)}>
          <SkipStart className="h-4 w-4" aria-hidden />
        </Button>
        <Button type="button" variant="primary" size="sm" aria-label={t("video.playPause")} onClick={toggle}>
          {playing ? <Pause className="h-4 w-4" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />}
        </Button>
        <Button type="button" variant="soft" size="sm" aria-label={t("video.stepForward")} onClick={() => step(1)}>
          <SkipEnd className="h-4 w-4" aria-hidden />
        </Button>
        <div role="group" aria-label={t("video.speed")} className="flex gap-1">
          {PLAYBACK_SPEEDS.map(value => (
            <Button
              key={value}
              type="button"
              size="xs"
              variant={speed === value ? "primary" : "soft"}
              aria-pressed={speed === value}
              onClick={() => setSpeed(value)}
            >
              {value}×
            </Button>
          ))}
        </div>
        <div role="group" aria-label={t("video.fps")} className="flex items-center gap-1">
          {FPS_CHOICES.map(value => (
            <Button
              key={value}
              type="button"
              size="xs"
              variant={fps === value ? "primary" : "soft"}
              aria-pressed={fps === value}
              className={cn("tabular-nums")}
              onClick={() => onFpsChange(value)}
            >
              {value} fps
            </Button>
          ))}
        </div>
      </div>
    </div>
  );
});
