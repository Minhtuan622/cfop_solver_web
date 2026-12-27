import type { BlindResult } from "./blindReconstruct";
import type { ReconstructResult } from "./reconstructVideo";
import type { AutoReadRequest, AutoReadResponse } from "./autoReadWorker";

/** Chiều rộng tối đa của khung đưa vào engine; nhỏ hơn thì nhanh hơn mà vẫn đủ đọc sticker. */
export const MAX_READ_WIDTH = 640;

/** Kết quả đọc: có `scramble` khi đọc mù (không biết scramble); đọc mù thất bại thì có `failure`. */
export type AutoReadResult = Omit<ReconstructResult, "energies"> & { scramble?: string; failure?: BlindResult["failure"] };

/** Kích thước khung đọc: giữ tỉ lệ, rộng tối đa `MAX_READ_WIDTH`. */
export function readSize(width: number, height: number): { width: number; height: number } {
  const scale = Math.min(1, MAX_READ_WIDTH / width);
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

export type ReadSessionInput = {
  /** Bỏ trống cả hai để đọc mù: engine tự suy ra scramble và hướng cầm. */
  scramble?: string;
  inspection?: string;
  fps: number;
  frameCount: number;
  size: { width: number; height: number };
  /** Trả về bộ đệm RGBA (width×height) của khung `index`; được chuyển sang Worker nên không dùng lại. */
  getFrame: (index: number) => Promise<ArrayBuffer>;
  onProgress?: (done: number, total: number) => void;
  signal?: AbortSignal;
};

/** Chạy engine trong Worker, cấp khung theo yêu cầu; huỷ bằng `signal` thì Worker bị dừng ngay. */
export function runReadSession(input: ReadSessionInput): Promise<AutoReadResult> {
  if (input.signal?.aborted) return Promise.reject(new DOMException("aborted", "AbortError"));
  return new Promise<AutoReadResult>((resolve, reject) => {
    const worker = new Worker(new URL("./autoReadWorker.ts", import.meta.url), { type: "module" });
    let closed = false;
    const finish = (settle: () => void) => {
      if (closed) return;
      closed = true;
      input.signal?.removeEventListener("abort", abort);
      worker.onmessage = null;
      worker.onerror = null;
      worker.terminate();
      settle();
    };
    const fail = (error: unknown) => finish(() => reject(error));
    const abort = () => fail(new DOMException("aborted", "AbortError"));

    input.signal?.addEventListener("abort", abort, { once: true });
    if (input.signal?.aborted) { abort(); return; }
    worker.onerror = event => fail(new Error(event.message));
    worker.onmessage = async (event: MessageEvent<AutoReadResponse>) => {
      if (closed) return;
      const message = event.data;
      try {
        if (message.type === "progress") input.onProgress?.(message.done, message.total);
        else if (message.type === "done") finish(() => resolve(message.result));
        else if (message.type === "error") fail(new Error(message.message));
        else {
          const buffer = await input.getFrame(message.index);
          // The decoder can finish after an abort, failure or completion.
          // Never transfer its buffer to a disposed session.
          if (closed) return;
          const reply: AutoReadRequest = { type: "frame", index: message.index, width: input.size.width, height: input.size.height, buffer };
          worker.postMessage(reply, [buffer]);
        }
      } catch (error) {
        fail(error);
      }
    };
    try {
      worker.postMessage({ type: "start", scramble: input.scramble, inspection: input.inspection, fps: input.fps, frameCount: input.frameCount } satisfies AutoReadRequest);
    } catch (error) {
      fail(error);
    }
  });
}
