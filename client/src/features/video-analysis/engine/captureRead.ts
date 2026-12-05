import { readSize, runReadSession, type AutoReadResult } from "./readSession";

/** Đồng hồ của trình phát được ghi lại: engine chờ đồng hồ tới mốc từng khung rồi lấy hình mới nhất. */
export type CaptureClock = {
  currentMs: () => number;
  playFromStart: () => void;
  pause: () => void;
};

export type CaptureReadOptions = {
  /** Phần tử chứa trình phát (phải tạo stacking context, vd `isolation: isolate`). */
  element: HTMLElement;
  clock: CaptureClock;
  scramble?: string;
  inspection?: string;
  fps: number;
  durationMs: number;
  onProgress?: (done: number, total: number) => void;
  signal?: AbortSignal;
};

type RestrictionTargetStatic = { fromElement: (element: Element) => Promise<unknown> };
type RestrictableTrack = MediaStreamTrack & { restrictTo?: (target: unknown) => Promise<void> };
type TrackProcessorCtor = new (init: { track: MediaStreamTrack }) => { readable: ReadableStream<VideoFrame> };

/** Element Capture (Chrome 132+ trên máy tính) cùng bộ đọc khung có sẵn. */
export function captureSupported(): boolean {
  const target = (globalThis as { RestrictionTarget?: RestrictionTargetStatic }).RestrictionTarget;
  return typeof target?.fromElement === "function" && "MediaStreamTrackProcessor" in globalThis && !!navigator.mediaDevices?.getDisplayMedia;
}

/** Số hình tối đa giữ lại (≈ 4 giây ở 30 fps, khoảng 100 MB ở 640×360). */
const MAX_BUFFERED = 120;

export const CAPTURE_DENIED = "capture-denied";
export const CAPTURE_STALLED = "capture-stalled";
export const CAPTURE_LAGGED = "capture-lagged";

/** Trình phát không chạy (dừng, đệm, quảng cáo) quá lâu thì thôi. */
const STALL_MS = 5000;
/** Khung cũ nhất còn giữ mà đã muộn hơn mốc cần lấy quá ngần này thì engine đã tụt lại quá xa. */
const MAX_LAG_MS = 1000;
/** Đợi trình phát về gần đầu video sau khi tua; quá ngần này coi như không tua được. */
const START_WAIT_MS = 5000;

const sleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

/**
 * Đọc lời giải từ trình phát nhúng (YouTube) mà không tải video: ghi lại đúng phần tử trình phát của chính tab này,
 * phát từ đầu ở tốc độ 1×, rồi cấp cho engine khung mới nhất tại mốc thời gian của từng khung. Cần người dùng cho phép chia sẻ tab.
 */
export async function captureReadVideo(options: CaptureReadOptions): Promise<AutoReadResult> {
  const Processor = (globalThis as { MediaStreamTrackProcessor?: TrackProcessorCtor }).MediaStreamTrackProcessor!;
  const Target = (globalThis as { RestrictionTarget?: RestrictionTargetStatic }).RestrictionTarget!;
  const stream = await navigator.mediaDevices
    .getDisplayMedia({ video: { frameRate: options.fps }, audio: false, preferCurrentTab: true } as DisplayMediaStreamOptions)
    .catch(error => {
      throw error instanceof DOMException && error.name === "NotAllowedError" ? new Error(CAPTURE_DENIED) : error;
    });
  const [track] = stream.getVideoTracks() as RestrictableTrack[];
  const stop = () => {
    options.clock.pause();
    stream.getTracks().forEach(item => item.stop());
  };
  try {
    if (!track.restrictTo) throw new Error("capture");
    await track.restrictTo(await Target.fromElement(options.element));
    const bounds = options.element.getBoundingClientRect();
    const size = readSize(Math.round(bounds.width), Math.round(bounds.height));
    const canvas = document.createElement("canvas");
    canvas.width = size.width;
    canvas.height = size.height;
    const context = canvas.getContext("2d", { willReadFrequently: true })!;
    /** Hình đã ghi kèm mốc thời gian của trình phát; giữ một đoạn đệm để engine (chậm hơn thời gian thực đôi lúc) vẫn lấy đúng khung theo mốc. */
    const buffered: { ms: number; buffer: ArrayBuffer }[] = [];
    const reader = new Processor({ track }).readable.getReader();
    // Chỉ nhận khung sau khi trình phát đã về đầu video, để khung cũ (trước khi tua) không mang mốc thời gian sai.
    let started = false;
    void (async () => {
      for (;;) {
        const { value, done } = await reader.read();
        if (done || !value) return;
        if (!started) {
          value.close();
          continue;
        }
        context.drawImage(value, 0, 0, size.width, size.height);
        value.close();
        buffered.push({ ms: options.clock.currentMs(), buffer: context.getImageData(0, 0, size.width, size.height).data.buffer });
        if (buffered.length > MAX_BUFFERED) buffered.shift();
      }
    })().catch(() => undefined);

    const frameCount = Math.max(2, Math.floor((options.durationMs * options.fps) / 1000));
    options.clock.playFromStart();
    const waitStart = Date.now();
    while (options.clock.currentMs() > 500) {
      if (Date.now() - waitStart > START_WAIT_MS) throw new Error(CAPTURE_STALLED);
      await sleep(20);
    }
    started = true;
    let lastMs = options.clock.currentMs();
    let lastAdvance = Date.now();
    return await runReadSession({
      scramble: options.scramble,
      inspection: options.inspection,
      fps: options.fps,
      frameCount,
      size,
      onProgress: options.onProgress,
      signal: options.signal,
      getFrame: async index => {
        const due = (index * 1000) / options.fps;
        while (!buffered.length || buffered[buffered.length - 1].ms < due) {
          if (options.signal?.aborted) throw new DOMException("aborted", "AbortError");
          const now = options.clock.currentMs();
          if (now !== lastMs) {
            lastMs = now;
            lastAdvance = Date.now();
          } else if (Date.now() - lastAdvance > STALL_MS) throw new Error(CAPTURE_STALLED);
          await sleep(8);
        }
        if (buffered[0].ms > due + MAX_LAG_MS) throw new Error(CAPTURE_LAGGED);
        let pick = 0;
        for (let i = 0; i < buffered.length && buffered[i].ms <= due; i += 1) pick = i;
        const [frame] = buffered.splice(0, pick + 1).slice(-1);
        return frame.buffer;
      },
    });
  } finally {
    stop();
  }
}
