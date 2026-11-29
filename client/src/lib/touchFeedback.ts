import { useEffect } from "react";

export type HapticCue = "start" | "stop" | "penalty" | "remove";

const PATTERNS: Record<HapticCue, number | number[]> = {
  start: 12,
  stop: [28, 40, 28],
  penalty: 18,
  remove: [20, 30, 20],
};

/** Rung nhẹ nếu thiết bị hỗ trợ (Android; iOS Safari không có Vibration API nên im lặng bỏ qua). */
export function haptic(cue: HapticCue, enabled = true) {
  if (!enabled || typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
  try {
    navigator.vibrate(PATTERNS[cue]);
  } catch {
    // Trình duyệt chặn rung (chưa có thao tác người dùng): không ảnh hưởng bấm giờ.
  }
}

type WakeLockLike = { release: () => Promise<void> };
type WakeLockNavigator = { wakeLock?: { request: (type: "screen") => Promise<WakeLockLike> } };

/**
 * Giữ màn hình sáng khi `active`. Trình duyệt tự nhả khóa lúc tab bị ẩn,
 * nên xin lại khi tab hiện lại. Trình duyệt không hỗ trợ thì không làm gì.
 */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    const api = typeof navigator === "undefined" ? undefined : (navigator as unknown as WakeLockNavigator).wakeLock;
    if (!active || !api) return;
    let lock: WakeLockLike | null = null;
    let cancelled = false;
    const acquire = () => {
      api
        .request("screen")
        .then(next => {
          if (cancelled) void next.release().catch(() => undefined);
          else lock = next;
        })
        .catch(() => undefined);
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") acquire();
    };
    acquire();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
      void lock?.release().catch(() => undefined);
    };
  }, [active]);
}

export type SwipeAction = "plusTwo" | "dnf" | null;

export const SWIPE_MIN_DISTANCE = 64;

/**
 * Vuốt ngang để gắn phạt: phải = +2, trái = DNF.
 * Cần đi đủ xa và chủ yếu theo chiều ngang (gấp đôi chiều dọc), để cuộn trang không vô tình gắn phạt.
 */
export function swipeAction(dx: number, dy: number): SwipeAction {
  if (Math.abs(dx) < SWIPE_MIN_DISTANCE || Math.abs(dx) < Math.abs(dy) * 2) return null;
  return dx > 0 ? "plusTwo" : "dnf";
}
