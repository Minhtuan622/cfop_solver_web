import { generateCycleAlgorithms } from "./bldCycleSearch";
import { planBldPlayback, type BldPlayback } from "./bldPlayback";

type Kind = "edge" | "corner";

export type BldCycleWorkerRequest =
  | { id: number; type: "plan"; input: Parameters<typeof planBldPlayback>[0] }
  | { id: number; type: "generate"; items: readonly (readonly [Kind, string])[] };
export type BldCycleWorkerResponse =
  | { id: number; ok: true; plan?: BldPlayback; generated?: Record<string, string> }
  | { id: number; ok: false; error: string };

self.onmessage = (event: MessageEvent<BldCycleWorkerRequest>) => {
  const request = event.data;
  let response: BldCycleWorkerResponse;
  try {
    response =
      request.type === "plan"
        ? { id: request.id, ok: true, plan: planBldPlayback(request.input) }
        : { id: request.id, ok: true, generated: generateCycleAlgorithms(request.items) };
  } catch (error) {
    response = { id: request.id, ok: false, error: error instanceof Error ? error.message : String(error) };
  }
  (self as unknown as Worker).postMessage(response);
};
