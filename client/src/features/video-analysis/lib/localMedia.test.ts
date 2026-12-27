import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { detectFps, probeDurationMs } from "./detectFps";
import { waitForMedia } from "./localMedia";
import { autoReadVideo } from "../engine/autoRead";

// A controllable media EventTarget: no fake assertion of browser codec support.
class Media extends EventTarget {
  duration = 3.5;
  videoWidth = 640;
  videoHeight = 360;
  emitOnLoad: string | null = "loadedmetadata";
  onSeek: (() => void) | null = null;
  removeAttribute = vi.fn();
  load = vi.fn();
  play = vi.fn(async () => {});
  pause = vi.fn();
  requestVideoFrameCallback = vi.fn(() => 12);
  cancelVideoFrameCallback = vi.fn();
  set src(_url: string) { if (this.emitOnLoad) this.dispatchEvent(new Event(this.emitOnLoad)); }
  set currentTime(_time: number) { this.onSeek?.(); }
}
let media: Media;
const revoke = vi.fn();
const create = vi.fn(() => "blob:media-test");
beforeEach(() => {
  vi.useFakeTimers();
  media = new Media();
  vi.stubGlobal("window", globalThis);
  vi.stubGlobal("document", { createElement: () => media });
  vi.stubGlobal("URL", { createObjectURL: create, revokeObjectURL: revoke });
  create.mockClear();
  revoke.mockClear();
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("bounded local video read", () => {
  it("observes synchronous metadata, then releases the object URL", async () => {
    expect(await probeDurationMs(new Blob())).toBe(3500);
    expect(revoke).toHaveBeenCalledWith("blob:media-test");
    expect(media.removeAttribute).toHaveBeenCalledWith("src");
    expect(vi.getTimerCount()).toBe(0);
  });
  it("distinguishes decode errors, unavailable duration, and stalled metadata", async () => {
    media.emitOnLoad = "error";
    await expect(probeDurationMs(new Blob())).rejects.toMatchObject({ reason: "decode" });
    media.emitOnLoad = "loadedmetadata";
    media.duration = 0;
    await expect(probeDurationMs(new Blob())).rejects.toMatchObject({ reason: "duration" });
    media.emitOnLoad = null;
    const pending = expect(probeDurationMs(new Blob(), undefined, 50)).rejects.toMatchObject({ reason: "timeout" });
    await vi.advanceTimersByTimeAsync(50);
    await pending;
    expect(revoke).toHaveBeenCalledTimes(3);
    expect(vi.getTimerCount()).toBe(0);
  });
  it("accepts a finite duration actually established by seek, not the artificial seek target", async () => {
    media.duration = Infinity;
    media.onSeek = () => {
      media.duration = 5.123;
      media.dispatchEvent(new Event("durationchange"));
    };
    expect(await probeDurationMs(new Blob())).toBe(5123);
    media.duration = Infinity;
    media.onSeek = null;
    const pending = expect(probeDurationMs(new Blob(), undefined, 30)).rejects.toMatchObject({ reason: "duration" });
    await vi.advanceTimersByTimeAsync(30);
    await pending;
  });
  it("aborts metadata and FPS immediately, disposes timers and ignores late events", async () => {
    media.emitOnLoad = null;
    const controller = new AbortController();
    const first = expect(probeDurationMs(new Blob(), controller.signal)).rejects.toMatchObject({ name: "AbortError" });
    controller.abort();
    await first;
    media.dispatchEvent(new Event("loadedmetadata"));
    const second = new AbortController();
    const fps = expect(detectFps(new Blob(), 1500, second.signal)).rejects.toMatchObject({ name: "AbortError" });
    second.abort();
    await fps;
    expect(media.cancelVideoFrameCallback).toHaveBeenCalledWith(12);
    expect(revoke).toHaveBeenCalledTimes(2);
    expect(vi.getTimerCount()).toBe(0);
  });
  it("bounds and cancels the actual auto-reader before any worker or canvas starts", async () => {
    media.emitOnLoad = null;
    const controller = new AbortController();
    const pending = expect(autoReadVideo({ source: new Blob(), durationMs: 1000, fps: 30, signal: controller.signal })).rejects.toMatchObject({ name: "AbortError" });
    controller.abort();
    await pending;
    expect(revoke).toHaveBeenCalledTimes(1);
    const timeout = expect(autoReadVideo({ source: new Blob(), durationMs: 1000, fps: 30 })).rejects.toMatchObject({ reason: "timeout" });
    await vi.advanceTimersByTimeAsync(8000);
    await timeout;
    expect(revoke).toHaveBeenCalledTimes(2);
    expect(vi.getTimerCount()).toBe(0);
  });
  it("bounds seek even if browser never dispatches seeked and ignores late seek events", async () => {
    const pending = expect(waitForMedia(media as unknown as HTMLVideoElement, "seeked", () => {}, undefined, 25)).rejects.toMatchObject({ reason: "timeout" });
    await vi.advanceTimersByTimeAsync(25);
    await pending;
    media.dispatchEvent(new Event("seeked"));
    expect(vi.getTimerCount()).toBe(0);
  });
});
