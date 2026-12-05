import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { PlayerControls } from "./PlayerControls";
import { MAX_VIDEO_SECONDS, type VideoPlayerHandle } from "./VideoPlayer";

type YtPlayer = {
  getCurrentTime: () => number;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  getPlayerState: () => number;
  setPlaybackRate: (rate: number) => void;
  getDuration: () => number;
  destroy: () => void;
};
type YtApi = {
  Player: new (
    element: HTMLElement,
    options: {
      videoId: string;
      host: string;
      playerVars: Record<string, number | string>;
      events: { onReady: () => void; onError: () => void; onStateChange: (event: { data: number }) => void };
    }
  ) => YtPlayer;
};
declare global {
  interface Window {
    YT?: YtApi;
    onYouTubeIframeAPIReady?: () => void;
  }
}

const API_SRC = "https://www.youtube.com/iframe_api";
let apiPromise: Promise<YtApi> | null = null;

/** Nạp IFrame API của YouTube đúng một lần cho cả trang. */
function loadYouTubeApi(): Promise<YtApi> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  apiPromise ??= new Promise<YtApi>((resolve, reject) => {
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previous?.();
      if (window.YT?.Player) resolve(window.YT);
      else reject(new Error("youtube"));
    };
    const script = document.createElement("script");
    script.src = API_SRC;
    script.async = true;
    script.onerror = () => {
      apiPromise = null;
      reject(new Error("youtube"));
    };
    document.head.appendChild(script);
  });
  return apiPromise;
}

const PLAYING = 1;

/** Nhúng trình phát YouTube (youtube-nocookie) với cùng giao diện điều khiển như video cục bộ; không tải video về. */
export const YouTubePlayer = forwardRef<
  VideoPlayerHandle,
  { videoId: string; fps: number; onFpsChange: (fps: number) => void; onTime: (ms: number) => void; onError: (reason: "long" | "youtube") => void }
>(function YouTubePlayer({ videoId, fps, onFpsChange, onTime, onError }, ref) {
  const mount = useRef<HTMLDivElement>(null);
  const player = useRef<YtPlayer | null>(null);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const stepTarget = useRef<{ seconds: number; at: number } | null>(null);
  const onTimeRef = useRef(onTime);
  const onErrorRef = useRef(onError);
  onTimeRef.current = onTime;
  onErrorRef.current = onError;

  useImperativeHandle(
    ref,
    () => ({
      currentMs: () => Math.round((player.current?.getCurrentTime() ?? 0) * 1000),
      durationMs: () => Math.round((player.current?.getDuration() ?? 0) * 1000),
      playFromStart: () => {
        player.current?.setPlaybackRate(1);
        player.current?.seekTo(0, true);
        player.current?.playVideo();
      },
      pause: () => player.current?.pauseVideo(),
      captureElement: () => mount.current,
      seekMs: ms => {
        player.current?.pauseVideo();
        player.current?.seekTo(Math.max(0, ms / 1000), true);
      },
    }),
    []
  );

  useEffect(() => {
    let cancelled = false;
    setReady(false);
    const host = mount.current;
    if (!host) return;
    const target = document.createElement("div");
    host.replaceChildren(target);
    loadYouTubeApi()
      .then(api => {
        if (cancelled) return;
        player.current = new api.Player(target, {
          videoId,
          host: "https://www.youtube-nocookie.com",
          playerVars: { playsinline: 1, rel: 0, modestbranding: 1, origin: window.location.origin },
          events: {
            onReady: () => {
              if (cancelled) return;
              setReady(true);
              if ((player.current?.getDuration() ?? 0) > MAX_VIDEO_SECONDS + 0.5) onErrorRef.current("long");
            },
            onError: () => onErrorRef.current("youtube"),
            onStateChange: event => setPlaying(event.data === PLAYING),
          },
        });
      })
      .catch(() => !cancelled && onErrorRef.current("youtube"));
    return () => {
      cancelled = true;
      player.current?.destroy();
      player.current = null;
      host.replaceChildren();
    };
  }, [videoId]);

  useEffect(() => {
    if (!ready) return;
    const timer = window.setInterval(() => {
      if (player.current) onTimeRef.current(Math.round(player.current.getCurrentTime() * 1000));
    }, 50);
    return () => window.clearInterval(timer);
  }, [ready]);

  useEffect(() => {
    if (ready) player.current?.setPlaybackRate(speed);
  }, [ready, speed]);

  const toggle = () => {
    if (!player.current) return;
    if (player.current.getPlayerState() === PLAYING) player.current.pauseVideo();
    else player.current.playVideo();
  };
  const step = (direction: 1 | -1) => {
    const current = player.current;
    if (!current) return;
    current.pauseVideo();
    // seekTo chạy bất đồng bộ: bấm nhanh liên tiếp thì tính từ đích vừa đặt, không đọc lại thời gian cũ.
    const recent = stepTarget.current && Date.now() - stepTarget.current.at < 500;
    const base = recent ? stepTarget.current!.seconds : current.getCurrentTime();
    const seconds = Math.max(0, base + direction / fps);
    stepTarget.current = { seconds, at: Date.now() };
    current.seekTo(seconds, true);
  };

  return (
    <div className="space-y-3">
      <div className="aspect-video w-full overflow-hidden rounded-card bg-surface-2 [isolation:isolate] [&_iframe]:h-full [&_iframe]:w-full" ref={mount} data-testid="youtube-frame" />
      <PlayerControls playing={playing} onToggle={toggle} onStep={step} speed={speed} onSpeed={setSpeed} fps={fps} onFpsChange={onFpsChange} />
    </div>
  );
});
