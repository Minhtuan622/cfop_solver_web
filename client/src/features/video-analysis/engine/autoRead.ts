import { readSize, runReadSession, type AutoReadResult } from "./readSession";

export { MAX_READ_WIDTH, readSize } from "./readSession";
export type { AutoReadResult } from "./readSession";

export type AutoReadOptions = {
  /** Video cục bộ (file người dùng chọn hoặc video vừa quay). */
  source: Blob;
  scramble?: string;
  inspection?: string;
  fps: number;
  durationMs: number;
  onProgress?: (done: number, total: number) => void;
  signal?: AbortSignal;
};

/**
 * Đọc lời giải từ video cục bộ: luồng chính tua từng khung rồi chuyển cho Worker xử lý để giao diện không bị đơ.
 * Việc tua khung kế tiếp chạy chồng với lúc Worker xử lý khung hiện tại.
 */
export async function autoReadVideo(options: AutoReadOptions): Promise<AutoReadResult> {
  const objectUrl = URL.createObjectURL(options.source);
  const video = document.createElement("video");
  video.muted = true;
  video.preload = "auto";
  video.src = objectUrl;
  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadeddata = () => resolve();
      video.onerror = () => reject(new Error("video"));
    });
    const size = readSize(video.videoWidth, video.videoHeight);
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const context = canvas.getContext("2d", { willReadFrequently: true })!;
    const frameCount = Math.max(2, Math.floor((options.durationMs * options.fps) / 1000));

    const extract = async (index: number): Promise<ArrayBuffer> => {
      const time = index / options.fps;
      if (Math.abs(video.currentTime - time) > 1e-4) {
        video.currentTime = time;
        await new Promise<void>(done => (video.onseeked = () => done()));
      }
      context.drawImage(video, 0, 0, size.width, size.height);
      return context.getImageData(0, 0, size.width, size.height).data.buffer;
    };
    let prefetched: { index: number; buffer: Promise<ArrayBuffer> } | null = null;
    return await runReadSession({
      scramble: options.scramble,
      inspection: options.inspection,
      fps: options.fps,
      frameCount,
      size,
      onProgress: options.onProgress,
      signal: options.signal,
      getFrame: async index => {
        const buffer = await (prefetched?.index === index ? prefetched.buffer : extract(index));
        prefetched = index + 1 < frameCount ? { index: index + 1, buffer: extract(index + 1) } : null;
        return buffer;
      },
    });
  } finally {
    URL.revokeObjectURL(objectUrl);
    video.removeAttribute("src");
    video.load();
  }
}
