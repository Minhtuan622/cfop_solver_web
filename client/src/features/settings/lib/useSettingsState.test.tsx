// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TIMER_INSPECTION_KEY } from "@/lib/appSettings";
import { useSettingsState } from "./useSettingsState";

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const settle = () => act(() => void vi.advanceTimersByTime(400));

describe("tự lưu và đặt lại cài đặt", () => {
  it("lưu được thì báo đã lưu", () => {
    const { result } = renderHook(() => useSettingsState());
    act(() => result.current.setInspection(false));
    settle();
    expect(localStorage.getItem(TIMER_INSPECTION_KEY)).toBe("off");
    expect(result.current.saveState).toBe("saved");
  });

  it("bộ nhớ từ chối thì báo chưa lưu được, không báo đã lưu", () => {
    const { result } = renderHook(() => useSettingsState());
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    act(() => result.current.setInspection(false));
    settle();
    expect(result.current.saveState).toBe("failed");
  });

  it("đặt lại một nhóm không đụng nhóm khác, hoàn tác trả về đúng giá trị cũ", () => {
    const { result } = renderHook(() => useSettingsState());
    act(() => {
      result.current.setInspection(false);
      result.current.setDailyGoal(30);
      result.current.updateSolver({ crossColor: "B" });
    });
    let undo = () => {};
    act(() => {
      undo = result.current.reset("timer");
    });
    expect(result.current.inspection).toBe(true);
    expect(result.current.dailyGoal).toBe(30);
    expect(result.current.solver.crossColor).toBe("B");
    act(() => undo());
    expect(result.current.inspection).toBe(false);
  });

  it("rời trang hoặc tải lại ngay sau khi đổi thì lựa chọn vẫn được lưu", () => {
    const first = renderHook(() => useSettingsState());
    act(() => first.result.current.setInspection(false));
    first.unmount();
    expect(localStorage.getItem(TIMER_INSPECTION_KEY)).toBe("off");
    const second = renderHook(() => useSettingsState());
    act(() => second.result.current.setInspection(true));
    act(() => void window.dispatchEvent(new Event("pagehide")));
    expect(localStorage.getItem(TIMER_INSPECTION_KEY)).toBe("on");
  });
});
