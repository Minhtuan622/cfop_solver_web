import { LocalVideoError, mediaAbortError, waitForMedia } from "./localMedia";

export const COMMON_FPS = [24, 25, 30, 50, 60, 120] as const;

/** Tốc độ khung hình gần nhất trong các mức phổ biến, suy từ khoảng cách giữa các khung (giây); không đủ dữ liệu thì 30. */
export function fpsFromDeltas(deltas: readonly number[]): number {
  const usable = deltas.filter(delta => delta > 0.004 && delta < 0.1).sort((a, b) => a - b);
  if (usable.length < 4) return 30;
  const median = usable[Math.floor(usable.length / 2)];
  const raw = 1 / median;
  return COMMON_FPS.reduce((best, fps) => (Math.abs(fps - raw) < Math.abs(best - raw) ? fps : best));
}

type FrameCallbackVideo = HTMLVideoElement & {
  requestVideoFrameCallback?: (callback: (now: number, metadata: { mediaTime: number }) => void) => number;
};

/** Phát thử video đã tắt tiếng chừng nửa giây để đo fps; trình duyệt không hỗ trợ hoặc lỗi thì trả 30. */
export async function detectFps(source: Blob, timeoutMs = 1500, signal?: AbortSignal): Promise<number> {
  if (signal?.aborted) throw mediaAbortError();
  const video = document.createElement("video") as FrameCallbackVideo;
  if (!video.requestVideoFrameCallback) return 30;
  const url = URL.createObjectURL(source);
  video.muted = true;
  video.playsInline = true;
  try {
    const times: number[] = [];
    await new Promise<void>((resolve, reject) => {
      let frame: number | undefined;
      let finished = false;
      const finish = (error?: DOMException) => {
        if (finished) return;
        finished = true;
        window.clearTimeout(timer);
        if (frame !== undefined) video.cancelVideoFrameCallback?.(frame);
        video.removeEventListener("error", failure);
        signal?.removeEventListener("abort", abort);
        if (error) reject(error);
        else resolve();
      };
      const failure = () => finish();
      const abort = () => finish(mediaAbortError());
      const timer = window.setTimeout(failure, timeoutMs);
      const onFrame = (_now: number, metadata: { mediaTime: number }) => {
        if (finished) return;
        times.push(metadata.mediaTime);
        if (times.length >= 24) finish();
        else frame = video.requestVideoFrameCallback!(onFrame);
      };
      video.addEventListener("error", failure);
      signal?.addEventListener("abort", abort, { once: true });
      try {
        video.src = url;
        if (finished) return;
        frame = video.requestVideoFrameCallback!(onFrame);
        void video.play().catch(failure);
      } catch { failure(); }
    });
    return fpsFromDeltas(times.slice(1).map((time, index) => time - times[index]));
  } finally {
    video.pause();
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
  }
}

/** Read finite positive duration only. Some browser-recorded WebMs need a seek to establish it. */
export async function probeDurationMs(source: Blob, signal?: AbortSignal, timeoutMs = 8_000): Promise<number> {
  if (signal?.aborted) throw mediaAbortError();
  const video = document.createElement("video");
  const url = URL.createObjectURL(source);
  try {
    video.preload = "metadata";
    await waitForMedia(video, "loadedmetadata", () => { video.src = url; }, signal, timeoutMs);
    if (video.duration === Infinity) {
      // A real durationchange after seeking is required; never infer length from the seek target.
      try {
        await waitForMedia(video, "durationchange", () => { video.currentTime = 1e101; }, signal, timeoutMs,
          () => Number.isFinite(video.duration) && video.duration > 0);
      } catch (error) {
        if (error instanceof LocalVideoError && error.reason === "timeout") throw new LocalVideoError("duration");
        throw error;
      }
    }
    if (!Number.isFinite(video.duration) || video.duration <= 0) throw new LocalVideoError("duration");
    return Math.round(video.duration * 1000);
  } finally {
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
  }
}
