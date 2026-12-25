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
/**
 * Cách sắp xếp thanh điều hướng, người dùng chọn ở Cài đặt, Giao diện:
 * - classic: các menu trên một hàng, Bấm giờ bấm một lần;
 * - center: Bấm giờ là nút nổi ở giữa, hai bên là vài mục lớn;
 * - side: máy tính và máy tính bảng dùng cột bên trái, điện thoại mở "Thêm" thành danh sách.
 */
export type NavStyle = "classic" | "center" | "side";

export const PHONE_NAV_QUERY =
  "(max-width: 767px), (orientation: landscape) and (max-height: 540px) and (pointer: coarse)";
export const TABLET_NAV_QUERY = "(min-width: 768px) and (pointer: coarse)";

export const TABLET_NAV_POSITIONS: readonly TabletNavPosition[] = ["top", "bottom", "left", "right"];
export const DEFAULT_TABLET_NAV_POSITION: TabletNavPosition = "top";
export const TABLET_NAV_POSITION_KEY = "cfop-tablet-nav-position";
export const NAV_STYLES: readonly NavStyle[] = ["classic", "center", "side"];
export const DEFAULT_NAV_STYLE: NavStyle = "classic";
export const NAV_STYLE_KEY = "cfop-nav-style";

export function useNavMode(): NavMode {
  const phone = useMediaQuery(PHONE_NAV_QUERY);
  const tablet = useMediaQuery(TABLET_NAV_QUERY);
  if (phone) return "phone";
  return tablet ? "tablet" : "desktop";
}

/** Một lựa chọn lưu trên máy: đọc, ghi và theo dõi, mọi nơi đang mở cập nhật ngay. */
function storedChoice<T extends string>(key: string, values: readonly T[], fallback: T) {
  const changeEvent = `${key}-change`;
  /** Chỉ dùng khi trình duyệt chặn localStorage. */
  let memory: T | null = null;
  const parse = (value: unknown) => (typeof value === "string" && (values as readonly string[]).includes(value) ? (value as T) : fallback);

  function read(): T {
    try {
      return parse(window.localStorage.getItem(key));
    } catch {
      return fallback;
    }
  }

  function write(value: T) {
    try {
      window.localStorage.setItem(key, value);
      memory = null;
    } catch {
      // Trình duyệt chặn lưu trữ: vẫn đổi trong phiên này, chỉ không nhớ lần sau.
      memory = value;
    }
    window.dispatchEvent(new Event(changeEvent));
  }

  function subscribe(callback: () => void) {
    if (typeof window === "undefined") return () => undefined;
    const onStorage = (event: StorageEvent) => {
      if (event.key === key) callback();
    };
    window.addEventListener(changeEvent, callback);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(changeEvent, callback);
      window.removeEventListener("storage", onStorage);
    };
  }

  const snapshot = (): T => (typeof window === "undefined" ? fallback : memory ?? read());

  function useChoice() {
    const value = useSyncExternalStore(subscribe, snapshot, () => fallback);
    const set = useCallback((next: T) => write(next), []);
    return [value, set] as const;
  }

  return { read, write, useChoice };
}

const position = storedChoice(TABLET_NAV_POSITION_KEY, TABLET_NAV_POSITIONS, DEFAULT_TABLET_NAV_POSITION);
const style = storedChoice(NAV_STYLE_KEY, NAV_STYLES, DEFAULT_NAV_STYLE);

export const readTabletNavPosition = position.read;
export const writeTabletNavPosition = position.write;
/** Vị trí navbar trên máy tính bảng. */
export const useTabletNavPosition = position.useChoice;

export const readNavStyle = style.read;
export const writeNavStyle = style.write;
export const useNavStyle = style.useChoice;

/** Kiểu cột bên chỉ đứng được ở trái hoặc phải; các kiểu khác giữ đúng vị trí đã chọn. */
export function tabletPlacement(navStyle: NavStyle, chosen: TabletNavPosition): TabletNavPosition {
  if (navStyle !== "side") return chosen;
  return chosen === "right" ? "right" : "left";
}
