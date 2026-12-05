const COMMON_FPS = [24, 25, 30, 50, 60, 120] as const;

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
export async function detectFps(source: Blob, timeoutMs = 1500): Promise<number> {
  const video = document.createElement("video") as FrameCallbackVideo;
  if (!video.requestVideoFrameCallback) return 30;
  const url = URL.createObjectURL(source);
  video.muted = true;
  video.playsInline = true;
  video.src = url;
  try {
    const times: number[] = [];
    await new Promise<void>(resolve => {
      const finish = () => resolve();
      const timer = window.setTimeout(finish, timeoutMs);
      const onFrame = (_now: number, metadata: { mediaTime: number }) => {
        times.push(metadata.mediaTime);
        if (times.length >= 24) {
          window.clearTimeout(timer);
          finish();
        } else video.requestVideoFrameCallback!(onFrame);
      };
      video.requestVideoFrameCallback!(onFrame);
      video.onerror = finish;
      void video.play().catch(finish);
    });
    return fpsFromDeltas(times.slice(1).map((time, index) => time - times[index]));
  } catch {
    return 30;
  } finally {
    video.pause();
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
  }
}

/** Độ dài video (ms) từ siêu dữ liệu; không đọc được thì 0. */
export async function probeDurationMs(source: Blob): Promise<number> {
  const video = document.createElement("video");
  const url = URL.createObjectURL(source);
  try {
    video.preload = "metadata";
    video.src = url;
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error("video"));
    });
    return Number.isFinite(video.duration) ? Math.round(video.duration * 1000) : 0;
  } catch {
    return 0;
  } finally {
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
  }
}
