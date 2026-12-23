// @vitest-environment jsdom
import { cleanup, renderHook, act } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useCloseRequest } from "./useCloseRequest";

class FakeWatcher {
  static live: FakeWatcher[] = [];
  onclose: (() => void) | null = null;
  constructor() { FakeWatcher.live.push(this); }
  destroy() { FakeWatcher.live = FakeWatcher.live.filter(item => item !== this); }
  request() { this.destroy(); this.onclose?.(); }
}

describe("useCloseRequest", () => {
  afterEach(() => { cleanup(); vi.unstubAllGlobals(); FakeWatcher.live = []; });

  it("đóng khi bấm Back, và nghe tiếp nếu nơi mở chưa chịu đóng", () => {
    vi.stubGlobal("CloseWatcher", FakeWatcher);
    const onClose = vi.fn();
    const { rerender } = renderHook(({ open }) => useCloseRequest(open, onClose), { initialProps: { open: true } });
    act(() => FakeWatcher.live[0]!.request());
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(FakeWatcher.live).toHaveLength(1);
    rerender({ open: false });
    expect(FakeWatcher.live).toHaveLength(0);
  });

  it("không làm gì khi trình duyệt không hỗ trợ", () => {
    expect(() => renderHook(() => useCloseRequest(true, () => undefined))).not.toThrow();
  });
});
