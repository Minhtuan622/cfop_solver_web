// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { keepOpenOnToast } from "./toastLayer";

describe("keepOpenOnToast", () => {
  it("chỉ giữ bảng mở khi bấm vào thông báo", () => {
    document.body.innerHTML = '<ol data-sonner-toaster><li><button id="undo"></button></li></ol><div id="other"></div>';
    const preventDefault = vi.fn();
    keepOpenOnToast({ target: document.getElementById("other"), preventDefault });
    expect(preventDefault).not.toHaveBeenCalled();
    keepOpenOnToast({ target: document.getElementById("undo"), preventDefault });
    expect(preventDefault).toHaveBeenCalledTimes(1);
  });
});
