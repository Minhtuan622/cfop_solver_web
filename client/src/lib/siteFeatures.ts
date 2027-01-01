import { useSyncExternalStore } from "react";
import { SITE_FEATURES, type SiteFeature } from "@shared/siteFeatures";

/**
 * Tính năng quản trị viên đang tắt, nhớ trên máy để thanh điều hướng không chớp mục đã tắt khi tải lại.
 * Đây chỉ để ẩn lối vào; máy chủ mới là nơi chặn.
 */
const KEY = "cfop-site-off";
const CHANGE_EVENT = `${KEY}-change`;

const NONE: ReadonlySet<SiteFeature> = new Set();
let memory: string | null = null;
let cachedRaw: string | null = null;
let cached = NONE;

function parse(raw: string | null): ReadonlySet<SiteFeature> {
  const list = (raw ?? "").split(",").filter((item): item is SiteFeature => (SITE_FEATURES as readonly string[]).includes(item));
  return list.length ? new Set(list) : NONE;
}

export function readFeaturesOff() {
  let raw = memory;
  if (raw === null) {
    try {
      raw = window.localStorage.getItem(KEY);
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

export function writeFeaturesOff(off: readonly SiteFeature[]) {
  const raw = [...off].sort().join(",");
  try {
    if (raw) window.localStorage.setItem(KEY, raw);
    else window.localStorage.removeItem(KEY);
    memory = null;
  } catch {
    memory = raw;
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function subscribe(callback: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === KEY) callback();
  };
  window.addEventListener(CHANGE_EVENT, callback);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, callback);
    window.removeEventListener("storage", onStorage);
  };
}

export function useFeaturesOff() {
  return useSyncExternalStore(subscribe, readFeaturesOff, () => NONE);
}
