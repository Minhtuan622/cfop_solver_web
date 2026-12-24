/**
 * Trang trí theo mùa (Giáng sinh, Tết). Mặc định tự bật theo ngày trên máy; người dùng chọn hẳn một
 * bộ hoặc tắt trong Cài đặt. Đây là lựa chọn của từng máy, không đồng bộ theo tài khoản.
 * Người ở Việt Nam thấy đủ bộ, người nơi khác chỉ thấy các ngày lễ chung (xem `detectAudience`).
 */
import { useSyncExternalStore } from "react";
import { readStoredValue, writeStoredValue } from "./browserStorage";
import {
  DECOR_STORAGE_KEY,
  REGION_STORAGE_KEY,
  activeSeason,
  detectAudience,
  parseDecorChoice,
  parseRegionChoice,
  type Audience,
  type DecorChoice,
  type RegionChoice,
  type Season,
} from "./seasonCalendar";

export * from "./seasonCalendar";

/** Bộ ngày lễ đoán được cho máy này, chưa tính lựa chọn trong Cài đặt. */
export function guessedAudience(uiLanguage: string): Audience {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? "";
  const languages = typeof navigator === "undefined" ? [] : navigator.languages ?? [navigator.language];
  return detectAudience(timeZone, languages, uiLanguage);
}

const listeners = new Set<() => void>();
/** Giữ lựa chọn trong phiên khi trình duyệt chặn lưu trữ. */
const unsaved = new Map<string, string>();

function read(key: string): string | null {
  return unsaved.get(key) ?? readStoredValue(key);
}

function write(key: string, value: string): void {
  if (writeStoredValue(key, value)) unsaved.delete(key);
  else unsaved.set(key, value);
  listeners.forEach(listener => listener());
}

export const readDecorChoice = (): DecorChoice => parseDecorChoice(read(DECOR_STORAGE_KEY));
export const writeDecorChoice = (choice: DecorChoice): void => write(DECOR_STORAGE_KEY, choice);
export const readRegionChoice = (): RegionChoice => parseRegionChoice(read(REGION_STORAGE_KEY));
export const writeRegionChoice = (choice: RegionChoice): void => write(REGION_STORAGE_KEY, choice);

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function useDecorChoice(): DecorChoice {
  return useSyncExternalStore(subscribe, readDecorChoice, () => "auto" as const);
}

export function useRegionChoice(): RegionChoice {
  return useSyncExternalStore(subscribe, readRegionChoice, () => "auto" as const);
}

export function useSeason(uiLanguage: string): Season | null {
  const choice = useDecorChoice();
  const region = useRegionChoice();
  return activeSeason(choice, new Date(), region === "auto" ? guessedAudience(uiLanguage) : region);
}

/** Trang cuộn dài thì có khung cảnh ở cuối; trang bấm giờ, chơi khối và trò chuyện giữ trống để khỏi vướng. */
const SCENE_PATHS = ["/settings", "/history", "/about", "/donate", "/guide", "/competition", "/leaderboard"];
/** Máy tính: các trang này chiếm đúng một màn hình và cuộn bên trong, thêm khung cảnh sẽ thành hai thanh cuộn. */
const FULL_HEIGHT_PATHS = ["/learn", "/daily", "/profile", "/wca"];
const CALM_PATHS = ["/timer", "/play", "/video", "/rooms", "/community/chat", "/community/messages", "/admin"];

const under = (path: string, base: string) => path === base || path.startsWith(`${base}/`);

export function seasonPlacement(path: string) {
  const fullHeight = FULL_HEIGHT_PATHS.some(base => under(path, base));
  return {
    scene: path === "/" || fullHeight || SCENE_PATHS.some(base => under(path, base)),
    sceneOnDesktop: !fullHeight,
    falling: !CALM_PATHS.some(base => under(path, base)),
  };
}
