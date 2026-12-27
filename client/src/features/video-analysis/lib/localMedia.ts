/** Local browser decode/read failures; never guess an unsupported codec from a filename. */
export class LocalVideoError extends Error {
  constructor(readonly reason: "decode" | "timeout" | "duration") {
    super(reason);
  }
}

export function mediaAbortError() {
  return new DOMException("aborted", "AbortError");
}

/** Register before initiating load/seek. Every exit removes listeners and clears its deadline. */
export function waitForMedia(
  video: HTMLVideoElement,
  event: "loadedmetadata" | "loadeddata" | "seeked" | "durationchange",
  begin: () => void,
  signal?: AbortSignal,
  timeoutMs = 8_000,
  ready: () => boolean = () => true,
): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) { reject(mediaAbortError()); return; }
    const finish = (error?: unknown) => {
      window.clearTimeout(timer);
      video.removeEventListener(event, complete);
      video.removeEventListener("error", failure);
      signal?.removeEventListener("abort", abort);
      if (error) reject(error);
      else resolve();
    };
    const complete = () => { if (ready()) finish(); };
    const failure = () => finish(new LocalVideoError("decode"));
    const abort = () => finish(mediaAbortError());
    const timer = window.setTimeout(() => finish(new LocalVideoError("timeout")), timeoutMs);
    video.addEventListener(event, complete);
    video.addEventListener("error", failure);
    signal?.addEventListener("abort", abort, { once: true });
    try { begin(); } catch { failure(); }
  });
}
