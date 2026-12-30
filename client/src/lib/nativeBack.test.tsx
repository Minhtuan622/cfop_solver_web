// @vitest-environment jsdom
import { cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { handleBack } from "./nativeBack";
import { useCloseRequest } from "./useCloseRequest";

const back = vi.spyOn(window.history, "back").mockImplementation(() => undefined);
const minimize = vi.fn();
const press = (canGoBack = true) => handleBack({ canGoBack, minimize });

describe("nút Back trong app Android", () => {
  afterEach(() => { cleanup(); document.body.innerHTML = ""; back.mockClear(); minimize.mockClear(); });

  it("đóng hộp mở sau cùng trước, không lùi trang bên dưới", () => {
    const outer = vi.fn();
    const inner = vi.fn();
    renderHook(() => useCloseRequest(true, outer));
    const second = renderHook(({ open }) => useCloseRequest(open, inner), { initialProps: { open: true } });
    press();
    expect(inner).toHaveBeenCalledTimes(1);
    expect(outer).not.toHaveBeenCalled();
    second.rerender({ open: false });
    press();
    expect(outer).toHaveBeenCalledTimes(1);
    expect(back).not.toHaveBeenCalled();
  });

  it("đang mở menu thì chỉ đóng menu", () => {
    const dialog = vi.fn();
    const onKey = vi.fn();
    renderHook(() => useCloseRequest(true, dialog));
    document.body.innerHTML = '<div role="listbox" data-state="open"></div>';
    document.addEventListener("keydown", onKey, { once: true });
    press();
    expect(onKey.mock.calls[0]![0].key).toBe("Escape");
    expect(dialog).not.toHaveBeenCalled();
  });

  it("không có gì mở thì lùi trang, ở màn đầu thì đưa app ra nền", () => {
    press();
    expect(back).toHaveBeenCalledTimes(1);
    press(false);
    expect(minimize).toHaveBeenCalledTimes(1);
  });
});
