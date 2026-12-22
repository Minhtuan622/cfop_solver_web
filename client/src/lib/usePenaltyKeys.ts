import { useEffect, useRef } from "react";

const PENALTY_KEYS = { "1": "none", "2": "+2", "3": "DNF" } as const;
export type PenaltyChoice = (typeof PENALTY_KEYS)[keyof typeof PENALTY_KEYS];

/** Phím 1, 2, 3 chọn OK, +2, DNF cho lượt vừa giải. Không bắt phím khi đang gõ chữ. */
export function usePenaltyKeys(enabled: boolean, onPick: (penalty: PenaltyChoice) => void) {
  const pick = useRef(onPick);
  pick.current = onPick;
  useEffect(() => {
    if (!enabled) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest?.("input, textarea, select, [contenteditable=true]")) return;
      const penalty = PENALTY_KEYS[event.key as keyof typeof PENALTY_KEYS];
      if (penalty) pick.current(penalty);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [enabled]);
}
