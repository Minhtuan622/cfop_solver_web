import { useSyncExternalStore } from "react";

const QUERY = "(pointer: coarse) and (max-width: 767px)";

function subscribe(callback: () => void) {
  if (typeof window === "undefined" || !window.matchMedia) return () => undefined;
  const media = window.matchMedia(QUERY);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}

function snapshot() {
  return typeof window !== "undefined" && Boolean(window.matchMedia) && window.matchMedia(QUERY).matches;
}

/** Điện thoại cảm ứng: menu và hộp thoại hiện thành bottom sheet thay vì popover. */
export function useSheetMode() {
  return useSyncExternalStore(subscribe, snapshot, () => false);
}
