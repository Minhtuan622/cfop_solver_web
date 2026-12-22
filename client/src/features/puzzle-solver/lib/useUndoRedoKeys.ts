import { useEffect } from "react";

/** Ctrl/Cmd+Z hoàn tác, Ctrl/Cmd+Y hoặc Shift+Z làm lại, trừ khi đang gõ trong ô nhập. */
export function useUndoRedoKeys({ canUndo, canRedo, disabled, onUndo, onRedo }: {
  canUndo?: boolean;
  canRedo?: boolean;
  disabled?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
}) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || disabled) return;
      const target = event.target;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement
      )
        return;
      const key = event.key.toLowerCase();
      if (key === "z" && !event.shiftKey && canUndo) {
        event.preventDefault();
        onUndo?.();
      } else if ((key === "y" || (key === "z" && event.shiftKey)) && canRedo) {
        event.preventDefault();
        onRedo?.();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [canUndo, canRedo, disabled, onUndo, onRedo]);
}
