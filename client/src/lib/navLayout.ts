import { useCallback, useSyncExternalStore } from "react";
import { useMediaQuery } from "./useMediaQuery";

/**
 * Ba kiểu điều hướng của app:
 * - phone: thanh tab dưới (điện thoại dọc, và điện thoại xoay ngang vì màn thấp và cảm ứng);
 * - tablet: navbar đặt được ở trên, dưới, trái hoặc phải (màn cảm ứng từ 768px);
 * - desktop: navbar trên cùng (máy dùng chuột).
 */
export type NavMode = "phone" | "tablet" | "desktop";
export type TabletNavPosition = "top" | "bottom" | "left" | "right";

export const PHONE_NAV_QUERY =
  "(max-width: 767px), (orientation: landscape) and (max-height: 540px) and (pointer: coarse)";
export const TABLET_NAV_QUERY = "(min-width: 768px) and (pointer: coarse)";

export const TABLET_NAV_POSITIONS: readonly TabletNavPosition[] = ["top", "bottom", "left", "right"];
export const DEFAULT_TABLET_NAV_POSITION: TabletNavPosition = "top";
export const TABLET_NAV_POSITION_KEY = "cfop-tablet-nav-position";
const CHANGE_EVENT = "cfop-tablet-nav-position-change";
/** Chỉ dùng khi trình duyệt chặn localStorage. */
let memory: TabletNavPosition | null = null;

export function useNavMode(): NavMode {
  const phone = useMediaQuery(PHONE_NAV_QUERY);
  const tablet = useMediaQuery(TABLET_NAV_QUERY);
  if (phone) return "phone";
  return tablet ? "tablet" : "desktop";
}

function isPosition(value: unknown): value is TabletNavPosition {
  return typeof value === "string" && (TABLET_NAV_POSITIONS as readonly string[]).includes(value);
}

export function readTabletNavPosition(): TabletNavPosition {
  try {
    const value = window.localStorage.getItem(TABLET_NAV_POSITION_KEY);
    return isPosition(value) ? value : DEFAULT_TABLET_NAV_POSITION;
  } catch {
    return DEFAULT_TABLET_NAV_POSITION;
  }
}

export function writeTabletNavPosition(value: TabletNavPosition) {
  try {
    window.localStorage.setItem(TABLET_NAV_POSITION_KEY, value);
    memory = null;
  } catch {
    // Trình duyệt chặn lưu trữ: vẫn đổi trong phiên này, chỉ không nhớ lần sau.
    memory = value;
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function subscribe(callback: () => void) {
  if (typeof window === "undefined") return () => undefined;
  const onStorage = (event: StorageEvent) => {
    if (event.key === TABLET_NAV_POSITION_KEY) callback();
  };
  window.addEventListener(CHANGE_EVENT, callback);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, callback);
    window.removeEventListener("storage", onStorage);
  };
}

function snapshot(): TabletNavPosition {
  if (typeof window === "undefined") return DEFAULT_TABLET_NAV_POSITION;
  return memory ?? readTabletNavPosition();
}

/** Vị trí navbar trên máy tính bảng; đổi ở Cài đặt, mọi nơi đang mở cập nhật ngay. */
export function useTabletNavPosition() {
  const position = useSyncExternalStore(subscribe, snapshot, () => DEFAULT_TABLET_NAV_POSITION);
  const setPosition = useCallback((value: TabletNavPosition) => writeTabletNavPosition(value), []);
  return [position, setPosition] as const;
}
