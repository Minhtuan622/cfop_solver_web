import { afterEach, describe, expect, it, vi } from "vitest";
import { generateCycleAlgorithms } from "./bldCycleSearch";
import { generateCycleAlgorithmsOffThread } from "./bldCycleEngine";
import type { BldCycleWorkerRequest, BldCycleWorkerResponse } from "./bldCycleWorker";

type Listener = (event: never) => void;

// Đóng vai Worker thật: chạy đúng đoạn code mà file worker chạy.
class FakeWorker {
  static crash = false;
  static requests: BldCycleWorkerRequest[] = [];
  private listeners = new Map<string, Set<Listener>>();
  addEventListener(type: string, fn: Listener) {
    (this.listeners.get(type) ?? this.listeners.set(type, new Set()).get(type)!).add(fn);
  }
  removeEventListener(type: string, fn: Listener) {
    this.listeners.get(type)?.delete(fn);
  }
  terminate() {}
  postMessage(request: BldCycleWorkerRequest) {
    FakeWorker.requests.push(request);
    queueMicrotask(() => {
      const emit = (type: string, event: unknown) => this.listeners.get(type)?.forEach(fn => fn(event as never));
      if (FakeWorker.crash) return emit("error", { message: "boom" });
      if (request.type !== "generate") throw new Error("unexpected request");
      const data: BldCycleWorkerResponse = { id: request.id, ok: true, generated: generateCycleAlgorithms(request.items) };
      emit("message", { data });
    });
  }
}

const ITEMS = [["corner", "CGH"], ["edge", "CGK"]] as const;

afterEach(() => {
  vi.unstubAllGlobals();
  FakeWorker.crash = false;
  FakeWorker.requests = [];
});

describe("tìm commutator ngoài luồng chính", () => {
  it("gửi việc sang worker và trả về đúng công thức như khi tính trên luồng này", async () => {
    const inline = generateCycleAlgorithms(ITEMS);
    expect(Object.keys(inline)).toEqual(["corner:CGH", "edge:CGK"]);
    vi.stubGlobal("Worker", FakeWorker);
    expect(await generateCycleAlgorithmsOffThread(ITEMS)).toEqual(inline);
    expect(FakeWorker.requests).toHaveLength(1);
  }, 30_000);

  it("tự tính trên luồng này khi worker hỏng", async () => {
    FakeWorker.crash = true;
    vi.stubGlobal("Worker", FakeWorker);
    expect(await generateCycleAlgorithmsOffThread(ITEMS)).toEqual(generateCycleAlgorithms(ITEMS));
  }, 30_000);

  it("tự tính trên luồng này khi trình duyệt không có Worker", async () => {
    vi.stubGlobal("Worker", undefined);
    expect(await generateCycleAlgorithmsOffThread(ITEMS)).toEqual(generateCycleAlgorithms(ITEMS));
  }, 30_000);
});
