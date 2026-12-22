// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";

const created: FakeContext[] = [];
class FakeContext {
  state = "suspended";
  resume = vi.fn(async () => void (this.state = "running"));
  constructor() {
    created.push(this);
  }
}

describe("tiếng dùng chung", () => {
  it("mở một context khi người dùng chạm rồi dùng lại cho mọi tiếng sau", async () => {
    vi.stubGlobal("AudioContext", FakeContext);
    const { audioContext, installAudioUnlock } = await import("./sound");
    installAudioUnlock(window);
    window.dispatchEvent(new Event("touchend"));
    expect(created).toHaveLength(1);
    expect(created[0]!.resume).toHaveBeenCalledTimes(1);
    expect(audioContext()).toBe(created[0]);
    expect(audioContext()).toBe(created[0]);
    expect(created).toHaveLength(1);
    vi.unstubAllGlobals();
  });
});
