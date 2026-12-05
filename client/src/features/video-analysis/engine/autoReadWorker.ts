import { reconstructBlind } from "./blindReconstruct";
import type { AutoReadResult } from "./readSession";
import { reconstructVideo } from "./reconstructVideo";

export type AutoReadRequest =
  | { type: "start"; scramble?: string; inspection?: string; fps: number; frameCount: number }
  | { type: "frame"; index: number; width: number; height: number; buffer: ArrayBuffer };

export type AutoReadResponse =
  | { type: "need"; index: number }
  | { type: "progress"; done: number; total: number }
  | { type: "done"; result: AutoReadResult }
  | { type: "error"; message: string };

type Frame = { width: number; height: number; data: Uint8ClampedArray };
/** Engine đọc khung tuần tự nên chỉ có tối đa một yêu cầu đang chờ. */
let waiting: ((frame: Frame) => void) | null = null;
const post = (message: AutoReadResponse) => (self as unknown as Worker).postMessage(message);

self.onmessage = (event: MessageEvent<AutoReadRequest>) => {
  const message = event.data;
  if (message.type === "frame") {
    const resolve = waiting;
    waiting = null;
    resolve?.({ width: message.width, height: message.height, data: new Uint8ClampedArray(message.buffer) });
    return;
  }
  const common = {
    fps: message.fps,
    frameCount: message.frameCount,
    readFrame: (index: number) =>
      new Promise<Frame>(resolve => {
        waiting = resolve;
        post({ type: "need", index });
      }),
    onProgress: (done: number, total: number) => post({ type: "progress", done, total }),
  };
  (message.scramble === undefined ? reconstructBlind(common) : reconstructVideo({ ...common, scramble: message.scramble, inspection: message.inspection ?? "" }))
    .then(({ energies: _energies, ...result }) => post({ type: "done", result }))
    .catch(error => post({ type: "error", message: error instanceof Error ? error.message : String(error) }));
};
