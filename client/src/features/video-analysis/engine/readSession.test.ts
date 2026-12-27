import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { runReadSession, type AutoReadResult, type ReadSessionInput } from "./readSession";
import type { AutoReadResponse } from "./autoReadWorker";
import { autoReadVideo } from "./autoRead";

class FakeWorker {
  static instances: FakeWorker[] = [];
  onmessage: ((event: MessageEvent<AutoReadResponse>) => void | Promise<void>) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null;
  postMessage = vi.fn();
  terminate = vi.fn();

  constructor() { FakeWorker.instances.push(this); }

  emit(data: AutoReadResponse) {
    return this.onmessage?.({ data } as MessageEvent<AutoReadResponse>);
  }
}

const result: AutoReadResult = { moves: [], stills: 2, runs: 1, threshold: 1, lostFrames: 0 };
const input = (overrides: Partial<ReadSessionInput> = {}): ReadSessionInput => ({
  fps: 30, frameCount: 2, size: { width: 1, height: 1 },
  getFrame: async () => new ArrayBuffer(4), ...overrides,
});
const deferred = <T>() => {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((done, fail) => { resolve = done; reject = fail; });
  return { promise, resolve, reject };
};

beforeEach(() => { FakeWorker.instances = []; vi.stubGlobal("Worker", FakeWorker); });
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("video reader worker session lifetime", () => {
  it("never creates a worker for an already cancelled read", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(runReadSession(input({ signal: controller.signal }))).rejects.toMatchObject({ name: "AbortError" });
    expect(FakeWorker.instances).toHaveLength(0);
  });

  it("cleans up the worker and abort listener on success, ignoring a queued stale callback", async () => {
    const controller = new AbortController();
    const remove = vi.spyOn(controller.signal, "removeEventListener");
    const progress = vi.fn();
    const task = runReadSession(input({ signal: controller.signal, onProgress: progress }));
    const worker = FakeWorker.instances[0];
    const queued = worker.onmessage!;
    await worker.emit({ type: "progress", done: 1, total: 2 });
    expect(progress).toHaveBeenCalledWith(1, 2);
    await worker.emit({ type: "done", result });
    await expect(task).resolves.toEqual(result);
    expect(worker.terminate).toHaveBeenCalledTimes(1);
    await queued({ data: { type: "progress", done: 2, total: 2 } } as MessageEvent<AutoReadResponse>);
    expect(progress).toHaveBeenCalledTimes(1);
    expect(remove).toHaveBeenCalledWith("abort", expect.any(Function));
    expect(worker.onmessage).toBeNull();
    expect(worker.onerror).toBeNull();
    controller.abort();
    expect(worker.terminate).toHaveBeenCalledTimes(1);
  });

  it("drops a deferred frame transfer and queued progress after cancellation", async () => {
    const controller = new AbortController();
    const pending = deferred<ArrayBuffer>();
    const getFrame = vi.fn(() => pending.promise);
    const progress = vi.fn();
    const remove = vi.spyOn(controller.signal, "removeEventListener");
    const task = runReadSession(input({ signal: controller.signal, getFrame, onProgress: progress }));
    const worker = FakeWorker.instances[0];
    const queued = worker.onmessage!;
    const requested = worker.emit({ type: "need", index: 0 });
    expect(getFrame).toHaveBeenCalledWith(0);
    controller.abort();
    await expect(task).rejects.toMatchObject({ name: "AbortError" });
    expect(worker.terminate).toHaveBeenCalledTimes(1);
    pending.resolve(new ArrayBuffer(4));
    await requested;
    await queued({ data: { type: "progress", done: 1, total: 2 } } as MessageEvent<AutoReadResponse>);
    expect(worker.postMessage).toHaveBeenCalledTimes(1); // initial start, no stale frame
    expect(progress).not.toHaveBeenCalled();
    expect(remove).toHaveBeenCalledWith("abort", expect.any(Function));
  });

  it("observes a pending frame rejection after cancellation without a second settlement or transfer", async () => {
    const controller = new AbortController();
    const pending = deferred<ArrayBuffer>();
    const task = runReadSession(input({ signal: controller.signal, getFrame: () => pending.promise }));
    const worker = FakeWorker.instances[0];
    const request = worker.emit({ type: "need", index: 0 });
    controller.abort();
    await expect(task).rejects.toMatchObject({ name: "AbortError" });
    pending.reject(new Error("late decoder rejection"));
    await expect(request).resolves.toBeUndefined();
    expect(worker.postMessage).toHaveBeenCalledTimes(1);
    expect(worker.terminate).toHaveBeenCalledTimes(1);
  });

  it("handles synchronous cancellation from a progress callback before any subsequent frame request", async () => {
    const controller = new AbortController();
    const getFrame = vi.fn(async () => new ArrayBuffer(4));
    const progress = vi.fn(() => controller.abort());
    const task = runReadSession(input({ signal: controller.signal, onProgress: progress, getFrame }));
    const worker = FakeWorker.instances[0];
    const queued = worker.onmessage!;
    const rejected = expect(task).rejects.toMatchObject({ name: "AbortError" });
    await worker.emit({ type: "progress", done: 1, total: 2 });
    await rejected;
    await queued({ data: { type: "need", index: 1 } } as MessageEvent<AutoReadResponse>);
    expect(progress).toHaveBeenCalledTimes(1);
    expect(getFrame).not.toHaveBeenCalled();
    expect(worker.postMessage).toHaveBeenCalledTimes(1);
    expect(worker.terminate).toHaveBeenCalledTimes(1);
  });

  it("settles and cleans up on a frame-read error", async () => {
    const controller = new AbortController();
    const remove = vi.spyOn(controller.signal, "removeEventListener");
    const task = runReadSession(input({ signal: controller.signal, getFrame: async () => { throw new Error("decode"); } }));
    const worker = FakeWorker.instances[0];
    const request = worker.emit({ type: "need", index: 0 });
    await expect(task).rejects.toThrow("decode");
    await request;
    expect(worker.terminate).toHaveBeenCalledTimes(1);
    expect(remove).toHaveBeenCalledWith("abort", expect.any(Function));
    expect(worker.onmessage).toBeNull();
  });

  it("cleans up engine-reported and worker errors exactly once", async () => {
    for (const kind of ["engine", "worker"] as const) {
      const controller = new AbortController();
      const remove = vi.spyOn(controller.signal, "removeEventListener");
      const task = runReadSession(input({ signal: controller.signal }));
      const worker = FakeWorker.instances.at(-1)!;
      if (kind === "engine") await worker.emit({ type: "error", message: "failed" });
      else worker.onerror!({ message: "failed" } as ErrorEvent);
      await expect(task).rejects.toThrow("failed");
      expect(remove).toHaveBeenCalledWith("abort", expect.any(Function));
      expect(worker.onmessage).toBeNull();
      expect(worker.onerror).toBeNull();
      controller.abort();
      expect(worker.terminate).toHaveBeenCalledTimes(1);
    }
  });

  it("cancels the actual local auto-reader during a pending seek and releases its media", async () => {
    class FakeVideo extends EventTarget {
      videoWidth = 1;
      videoHeight = 1;
      currentTime = 0;
      removeAttribute = vi.fn();
      load = vi.fn();
      set src(_value: string) { this.dispatchEvent(new Event("loadeddata")); }
    }
    const video = new FakeVideo();
    const draw = vi.fn();
    const revoke = vi.fn();
    vi.stubGlobal("window", globalThis);
    vi.stubGlobal("document", { createElement: (tag: string) => tag === "video" ? video : {
      getContext: () => ({ drawImage: draw, getImageData: () => ({ data: new Uint8ClampedArray(4) }) }),
    } });
    class FakeUrl extends URL {}
    vi.stubGlobal("URL", Object.assign(FakeUrl, {
      createObjectURL: () => "blob:fake-local-media", revokeObjectURL: revoke,
    }));
    const controller = new AbortController();
    const task = autoReadVideo({ source: new Blob(), durationMs: 1000, fps: 30, signal: controller.signal });
    // Worker construction follows the synchronous synthetic loadeddata event.
    await vi.waitFor(() => expect(FakeWorker.instances).toHaveLength(1));
    const worker = FakeWorker.instances[0];
    const pending = worker.emit({ type: "need", index: 1 });
    expect(video.currentTime).toBe(1 / 30);
    controller.abort();
    await expect(task).rejects.toMatchObject({ name: "AbortError" });
    await pending;
    video.dispatchEvent(new Event("seeked"));
    expect(draw).not.toHaveBeenCalled();
    expect(worker.postMessage).toHaveBeenCalledTimes(1);
    expect(worker.terminate).toHaveBeenCalledTimes(1);
    expect(revoke).toHaveBeenCalledWith("blob:fake-local-media");
    expect(video.removeAttribute).toHaveBeenCalledWith("src");
    expect(video.load).toHaveBeenCalledTimes(1);
  });

  it("transfers exactly the requested live frame before successful completion", async () => {
    const buffer = new ArrayBuffer(4);
    const task = runReadSession(input({ getFrame: async () => buffer }));
    const worker = FakeWorker.instances[0];
    await worker.emit({ type: "need", index: 1 });
    expect(worker.postMessage).toHaveBeenLastCalledWith({ type: "frame", index: 1, width: 1, height: 1, buffer }, [buffer]);
    await worker.emit({ type: "done", result });
    await expect(task).resolves.toEqual(result);
    expect(worker.terminate).toHaveBeenCalledTimes(1);
  });
});
