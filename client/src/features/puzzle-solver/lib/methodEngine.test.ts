import { afterEach, describe, expect, it, vi } from "vitest";
import { MethodUnavailableError } from "./methodSolver";
import { methodPhases } from "./methodPlan";
import { solveWithMethod } from "./methods";
import type { MethodWorkerRequest, MethodWorkerResponse } from "./methodWorker";

type Listener = (event: never) => void;

// Stands in for the real worker: runs the same code the worker file runs.
class FakeWorker {
  static mode: "ok" | "unavailable" | "crash" = "ok";
  static started = 0;
  private listeners = new Map<string, Set<Listener>>();
  constructor() {
    FakeWorker.started += 1;
  }
  addEventListener(type: string, fn: Listener) {
    (this.listeners.get(type) ?? this.listeners.set(type, new Set()).get(type)!).add(fn);
  }
  removeEventListener(type: string, fn: Listener) {
    this.listeners.get(type)?.delete(fn);
  }
  terminate() {}
  postMessage({ id, puzzle, start, context }: MethodWorkerRequest) {
    queueMicrotask(() => {
      const emit = (type: string, event: unknown) => this.listeners.get(type)?.forEach(fn => fn(event as never));
      if (FakeWorker.mode === "crash") return emit("error", { message: "boom" });
      const data: MethodWorkerResponse =
        FakeWorker.mode === "unavailable"
          ? { id, ok: false, unavailable: true, error: "goal-not-reached" }
          : { id, ok: true, phases: methodPhases(puzzle, start, context) };
      emit("message", { data });
    });
  }
}

const SCRAMBLE = "R U R' U' F R2 U' R U R' F'";

afterEach(() => {
  vi.unstubAllGlobals();
  FakeWorker.started = 0;
});

describe("method solver worker", () => {
  it("gives the same phases in the worker as on the calling thread", async () => {
    vi.stubGlobal("Worker", undefined);
    const inline = await solveWithMethod("222", SCRAMBLE, null);
    FakeWorker.mode = "ok";
    vi.stubGlobal("Worker", FakeWorker);
    expect(await solveWithMethod("222", SCRAMBLE, null)).toEqual(inline);
    expect(FakeWorker.started).toBeGreaterThan(0);
  });

  it("keeps MethodUnavailableError for the caller's shortest-solution fallback", async () => {
    FakeWorker.mode = "unavailable";
    vi.stubGlobal("Worker", FakeWorker);
    await expect(solveWithMethod("222", SCRAMBLE, null)).rejects.toBeInstanceOf(MethodUnavailableError);
  });

  it("falls back to the calling thread when the worker crashes", async () => {
    vi.stubGlobal("Worker", undefined);
    const inline = await solveWithMethod("pyram", "R L' U B' L R' U'", null);
    FakeWorker.mode = "crash";
    vi.stubGlobal("Worker", FakeWorker);
    expect(await solveWithMethod("pyram", "R L' U B' L R' U'", null)).toEqual(inline);
  });
});
