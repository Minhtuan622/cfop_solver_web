import { useSyncExternalStore } from "react";

/**
 * Mục người dùng tự chọn trên thanh điều hướng, lưu trên máy này như kiểu thanh điều hướng.
 * - hidden: menu (hoặc nút Tin nhắn) đã ẩn khỏi navbar máy tính và máy tính bảng;
 * - pinned: trang được đưa thẳng lên navbar;
 * - tabs: các mục ở thanh dưới điện thoại theo thứ tự; null là theo kiểu thanh đang chọn.
 */
export type NavCustom = {
  hidden: readonly string[];
  pinned: readonly string[];
  tabs: readonly string[] | null;
};

export const NAV_CUSTOM_KEY = "cfop-nav-custom";
export const DEFAULT_NAV_CUSTOM: NavCustom = { hidden: [], pinned: [], tabs: null };
/** Nhiều hơn thì navbar máy tính nhỏ phải xuống hàng. */
export const MAX_PINNED = 3;
/** Thêm nút "Thêm" là năm ô, vừa khít màn 320px. */
export const MAX_PHONE_TABS = 4;
/** Id của nút Tin nhắn trong danh sách ẩn. */
export const CHAT_NAV_ID = "chat";

const CHANGE_EVENT = `${NAV_CUSTOM_KEY}-change`;

const strings = (value: unknown) =>
  Array.isArray(value) ? [...new Set(value.filter((item): item is string => typeof item === "string"))] : [];

function parse(raw: string | null): NavCustom {
  if (!raw) return DEFAULT_NAV_CUSTOM;
  try {
    const data = JSON.parse(raw) as Partial<Record<keyof NavCustom, unknown>> | null;
    const tabs = strings(data?.tabs).slice(0, MAX_PHONE_TABS);
    return {
      hidden: strings(data?.hidden),
      pinned: strings(data?.pinned).slice(0, MAX_PINNED),
      tabs: tabs.length ? tabs : null,
    };
  } catch {
    return DEFAULT_NAV_CUSTOM;
  }
}

/** Chỉ dùng khi trình duyệt chặn localStorage. */
let memory: string | null = null;
let cachedRaw: string | null = null;
let cached = DEFAULT_NAV_CUSTOM;

/** Trả cùng một object khi dữ liệu chưa đổi, để useSyncExternalStore không vẽ lại mãi. */
export function readNavCustom(): NavCustom {
  let raw = memory;
  if (raw === null) {
    try {
      raw = window.localStorage.getItem(NAV_CUSTOM_KEY);
    } catch {
      raw = null;
    }
  }
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cached = parse(raw);
  }
  return cached;
}

export function writeNavCustom(next: NavCustom) {
  const untouched = !next.hidden.length && !next.pinned.length && !next.tabs?.length;
  const raw = JSON.stringify(next);
  try {
    if (untouched) window.localStorage.removeItem(NAV_CUSTOM_KEY);
    else window.localStorage.setItem(NAV_CUSTOM_KEY, raw);
    memory = null;
  } catch {
    // Trình duyệt chặn lưu trữ: vẫn đổi trong phiên này.
    memory = raw;
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function subscribe(callback: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === NAV_CUSTOM_KEY) callback();
  };
  window.addEventListener(CHANGE_EVENT, callback);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, callback);
    window.removeEventListener("storage", onStorage);
  };
}

export function useNavCustom(): NavCustom {
  return useSyncExternalStore(subscribe, readNavCustom, () => DEFAULT_NAV_CUSTOM);
}
