import { reconstructVideo, type ReconstructResult } from "./reconstructVideo";

export type AutoReadRequest =
  | { type: "start"; scramble: string; inspection: string; fps: number; frameCount: number }
  | { type: "frame"; index: number; width: number; height: number; buffer: ArrayBuffer };

export type AutoReadResponse =
  | { type: "need"; index: number }
  | { type: "progress"; done: number; total: number }
  | { type: "done"; result: Omit<ReconstructResult, "energies"> }
  | { type: "error"; message: string };

const pending = new Map<number, (frame: { width: number; height: number; data: Uint8ClampedArray }) => void>();
const post = (message: AutoReadResponse) => (self as unknown as Worker).postMessage(message);

self.onmessage = (event: MessageEvent<AutoReadRequest>) => {
  const message = event.data;
  if (message.type === "frame") {
    const resolve = pending.get(message.index);
    if (resolve) {
      pending.delete(message.index);
      resolve({ width: message.width, height: message.height, data: new Uint8ClampedArray(message.buffer) });
    }
    return;
  }
  reconstructVideo({
    scramble: message.scramble,
    inspection: message.inspection,
    fps: message.fps,
    frameCount: message.frameCount,
    readFrame: index =>
      new Promise(resolve => {
        pending.set(index, resolve);
        post({ type: "need", index });
      }),
    onProgress: (done, total) => post({ type: "progress", done, total }),
  })
    .then(({ energies: _energies, ...result }) => post({ type: "done", result }))
    .catch(error => post({ type: "error", message: error instanceof Error ? error.message : String(error) }));
};
