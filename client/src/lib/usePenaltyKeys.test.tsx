// @vitest-environment jsdom
import { fireEvent, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { usePenaltyKeys } from "./usePenaltyKeys";

describe("usePenaltyKeys", () => {
  it("phím 1, 2, 3 chọn phạt, bỏ qua khi đang gõ hoặc kèm Ctrl", () => {
    const pick = vi.fn();
    renderHook(() => usePenaltyKeys(true, pick));
    fireEvent.keyDown(window, { key: "2" });
    fireEvent.keyDown(window, { key: "3" });
    fireEvent.keyDown(window, { key: "1", ctrlKey: true });
    const input = document.body.appendChild(document.createElement("input"));
    fireEvent.keyDown(input, { key: "1" });
    input.remove();
    expect(pick.mock.calls).toEqual([["+2"], ["DNF"]]);
  });

  it("không bắt phím khi chưa có lượt chờ", () => {
    const pick = vi.fn();
    renderHook(() => usePenaltyKeys(false, pick));
    fireEvent.keyDown(window, { key: "1" });
    expect(pick).not.toHaveBeenCalled();
  });
});
