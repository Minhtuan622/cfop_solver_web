import type { ReconstructResult } from "./reconstructVideo";
import type { AutoReadRequest, AutoReadResponse } from "./autoReadWorker";

/** Chiều rộng tối đa của khung đưa vào engine; nhỏ hơn thì nhanh hơn mà vẫn đủ đọc sticker. */
export const MAX_READ_WIDTH = 640;

export type AutoReadOptions = {
  /** Video cục bộ (file người dùng chọn hoặc video vừa quay). */
  source: Blob;
  scramble: string;
  inspection: string;
  fps: number;
  durationMs: number;
  onProgress?: (done: number, total: number) => void;
  signal?: AbortSignal;
};

export type AutoReadResult = Omit<ReconstructResult, "energies">;

/** Kích thước khung đọc: giữ tỉ lệ, rộng tối đa `MAX_READ_WIDTH`. */
export function readSize(width: number, height: number): { width: number; height: number } {
  const scale = Math.min(1, MAX_READ_WIDTH / width);
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/**
 * Đọc lời giải từ video cục bộ: luồng chính tua từng khung rồi chuyển cho Worker xử lý để giao diện không bị đơ.
 * Huỷ bằng `signal` thì Worker bị dừng ngay.
 */
export async function autoReadVideo(options: AutoReadOptions): Promise<AutoReadResult> {
  const objectUrl = URL.createObjectURL(options.source);
  const video = document.createElement("video");
  video.muted = true;
  video.preload = "auto";
  video.src = objectUrl;
  await new Promise<void>((resolve, reject) => {
    video.onloadeddata = () => resolve();
    video.onerror = () => reject(new Error("video"));
  }).catch(error => {
    URL.revokeObjectURL(objectUrl);
    throw error;
  });
  const size = readSize(video.videoWidth, video.videoHeight);
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  const frameCount = Math.max(2, Math.floor((options.durationMs * options.fps) / 1000));

  const worker = new Worker(new URL("./autoReadWorker.ts", import.meta.url), { type: "module" });
  try {
    return await new Promise<AutoReadResult>((resolve, reject) => {
      const abort = () => reject(new DOMException("aborted", "AbortError"));
      if (options.signal?.aborted) return abort();
      options.signal?.addEventListener("abort", abort, { once: true });
      worker.onerror = event => reject(new Error(event.message));
      worker.onmessage = async (event: MessageEvent<AutoReadResponse>) => {
        const message = event.data;
        if (message.type === "progress") options.onProgress?.(message.done, message.total);
        else if (message.type === "done") resolve(message.result);
        else if (message.type === "error") reject(new Error(message.message));
        else {
          const time = message.index / options.fps;
          if (Math.abs(video.currentTime - time) > 1e-4) {
            video.currentTime = time;
            await new Promise<void>(done => (video.onseeked = () => done()));
          }
          context.drawImage(video, 0, 0, size.width, size.height);
          const { data } = context.getImageData(0, 0, size.width, size.height);
          const reply: AutoReadRequest = { type: "frame", index: message.index, width: size.width, height: size.height, buffer: data.buffer };
          worker.postMessage(reply, [data.buffer]);
        }
      };
      worker.postMessage({ type: "start", scramble: options.scramble, inspection: options.inspection, fps: options.fps, frameCount } satisfies AutoReadRequest);
    });
  } finally {
    worker.terminate();
    URL.revokeObjectURL(objectUrl);
    video.removeAttribute("src");
    video.load();
  }
}
