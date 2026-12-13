import { useCallback, useSyncExternalStore } from "react";

/** Theo dõi một media query. Trả về `fallback` khi chạy ngoài trình duyệt hoặc thiếu matchMedia. */
export function useMediaQuery(query: string, fallback = false) {
  const subscribe = useCallback(
    (callback: () => void) => {
      if (typeof window === "undefined" || !window.matchMedia) return () => undefined;
      const media = window.matchMedia(query);
      media.addEventListener("change", callback);
      return () => media.removeEventListener("change", callback);
    },
    [query]
  );
  return useSyncExternalStore(
    subscribe,
    () => (typeof window !== "undefined" && window.matchMedia ? window.matchMedia(query).matches : fallback),
    () => fallback
  );
}
