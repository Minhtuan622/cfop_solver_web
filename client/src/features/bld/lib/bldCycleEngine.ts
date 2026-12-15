import { generateCycleAlgorithms } from "./bldCycleSearch";
import { planBldPlayback, type BldPlayback } from "./bldPlayback";
import type { BldCycleWorkerRequest, BldCycleWorkerResponse } from "./bldCycleWorker";

type Kind = "edge" | "corner";
type PlanInput = Parameters<typeof planBldPlayback>[0];
type Payload = { type: "plan"; input: PlanInput } | { type: "generate"; items: readonly (readonly [Kind, string])[] };

class WorkerCrash extends Error {}

let worker: Worker | null = null;
let nextId = 1;

function getWorker(): Worker {
  worker ??= new Worker(new URL("./bldCycleWorker.ts", import.meta.url), { type: "module" });
  return worker;
}

function runInWorker(payload: Payload): Promise<Extract<BldCycleWorkerResponse, { ok: true }>> {
  const target = getWorker();
  const id = nextId++;
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      target.removeEventListener("message", onMessage);
      target.removeEventListener("error", onError);
    };
    const onMessage = (event: MessageEvent<BldCycleWorkerResponse>) => {
      if (event.data.id !== id) return;
      cleanup();
      if (event.data.ok) resolve(event.data);
      else reject(new Error(event.data.error));
    };
    const onError = (event: ErrorEvent) => {
      cleanup();
      worker?.terminate();
      worker = null;
      reject(new WorkerCrash(event.message || "bld-cycle-worker-failed"));
    };
    target.addEventListener("message", onMessage);
    target.addEventListener("error", onError);
    target.postMessage({ id, ...payload } as BldCycleWorkerRequest);
  });
}

async function offThread<T>(payload: Payload, pick: (data: Extract<BldCycleWorkerResponse, { ok: true }>) => T, onThread: () => T) {
  if (typeof Worker === "undefined") return onThread();
  try {
    return pick(await runInWorker(payload));
  } catch (error) {
    if (!(error instanceof WorkerCrash)) throw error;
    return onThread();
  }
}

/**
 * Bảng commutator mất vài trăm mili giây để dựng (lâu hơn nhiều trên điện thoại), nên lời giải BLD và công thức
 * tự tính được làm trong Web Worker. Trình duyệt không có Worker, hoặc Worker không chạy được, thì làm ngay trên luồng này.
 */
export function planBldPlaybackOffThread(input: PlanInput): Promise<BldPlayback> {
  const plain: PlanInput = { ...input, profile: { preferredAlgorithms: input.profile.preferredAlgorithms } };
  return offThread({ type: "plan", input: plain }, data => data.plan as BldPlayback, () => planBldPlayback(plain));
}

export function generateCycleAlgorithmsOffThread(items: readonly (readonly [Kind, string])[]): Promise<Record<string, string>> {
  return offThread({ type: "generate", items }, data => data.generated ?? {}, () => generateCycleAlgorithms(items));
}
