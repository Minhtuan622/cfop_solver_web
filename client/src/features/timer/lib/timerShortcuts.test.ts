import { describe, expect, it } from "vitest";
import { timerShortcutFor } from "./timerShortcuts";

const key = (code: string, extra: Partial<KeyboardEvent> = {}) => ({ altKey: true, ctrlKey: false, metaKey: false, shiftKey: false, code, ...extra });

describe("phím tắt màn bấm giờ", () => {
  it("Alt+1, 2, 3 đổi phạt, Alt+Z xoá", () => {
    expect(timerShortcutFor(key("Digit1"))).toEqual({ kind: "penalty", penalty: "none" });
    expect(timerShortcutFor(key("Digit2"))).toEqual({ kind: "penalty", penalty: "+2" });
    expect(timerShortcutFor(key("Digit3"))).toEqual({ kind: "penalty", penalty: "DNF" });
    expect(timerShortcutFor(key("KeyZ"))).toEqual({ kind: "delete" });
  });

  it("bỏ qua khi thiếu Alt hay có phím bổ trợ khác", () => {
    expect(timerShortcutFor(key("Digit2", { altKey: false }))).toBeNull();
    expect(timerShortcutFor(key("Digit2", { ctrlKey: true }))).toBeNull();
    expect(timerShortcutFor(key("Digit2", { metaKey: true }))).toBeNull();
    expect(timerShortcutFor(key("KeyQ"))).toBeNull();
  });
});
