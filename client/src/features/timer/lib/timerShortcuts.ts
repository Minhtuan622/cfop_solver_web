import { useEffect, useRef } from "react";
import type { SolvePenalty } from "@/lib/solveHistory";

/** Phím tắt cho lượt vừa giải, giống csTimer: Alt+1 bỏ phạt, Alt+2 phạt +2, Alt+3 DNF, Alt+Z xoá. */
export type TimerShortcut = { kind: "penalty"; penalty: SolvePenalty } | { kind: "delete" };

export function timerShortcutFor(event: Pick<KeyboardEvent, "altKey" | "ctrlKey" | "metaKey" | "shiftKey" | "code">): TimerShortcut | null {
  if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return null;
  switch (event.code) {
    case "Digit1":
      return { kind: "penalty", penalty: "none" };
    case "Digit2":
      return { kind: "penalty", penalty: "+2" };
    case "Digit3":
      return { kind: "penalty", penalty: "DNF" };
    case "KeyZ":
      return { kind: "delete" };
    default:
      return null;
  }
}

function isTyping(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
}

/** Lắng nghe phím tắt khi đồng hồ không chạy và không gõ vào ô nhập. */
export function useTimerShortcuts(enabled: boolean, onShortcut: (shortcut: TimerShortcut) => void) {
  const handler = useRef(onShortcut);
  handler.current = onShortcut;
  useEffect(() => {
    if (!enabled) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || isTyping(event.target)) return;
      // Đang mở hộp thoại thì "lượt vừa giải" không phải lượt đang xem: không đổi gì.
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
      const shortcut = timerShortcutFor(event);
      if (!shortcut) return;
      event.preventDefault();
      handler.current(shortcut);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [enabled]);
}
