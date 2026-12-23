/**
 * Trang trí theo mùa (Giáng sinh, Tết). Mặc định tự bật theo ngày trên máy; người dùng chọn hẳn một
 * bộ hoặc tắt trong Cài đặt. Đây là lựa chọn của từng máy, không đồng bộ theo tài khoản.
 */
import { useSyncExternalStore } from "react";
import { readStoredValue, writeStoredValue } from "./browserStorage";

export type Season = "noel" | "tet";
export const DECOR_CHOICES = ["auto", "noel", "tet", "off"] as const;
export type DecorChoice = (typeof DECOR_CHOICES)[number];
export const DECOR_STORAGE_KEY = "cfop-season-decor";

/** Mùng 1 Tết theo lịch Việt Nam, [tháng, ngày]. Hết bảng thì thêm năm mới (2030 lệch lịch Trung Quốc một ngày). */
const TET_DAYS: Record<number, readonly [number, number]> = {
  2027: [2, 6],
  2028: [1, 26],
  2029: [2, 13],
  2030: [2, 2],
  2031: [1, 23],
  2032: [2, 11],
};
const DAY_MS = 86_400_000;
/** Bật từ khoảng rằm tháng Chạp tới mùng 10. */
const TET_DAYS_BEFORE = 15;
const TET_DAYS_AFTER = 9;

/** Mùa trang trí của một ngày theo giờ máy: Tết quanh mùng 1, Giáng sinh trọn tháng 12. */
export function seasonOf(date: Date): Season | null {
  const year = date.getFullYear();
  const tet = TET_DAYS[year];
  if (tet) {
    const today = Date.UTC(year, date.getMonth(), date.getDate());
    const days = Math.round((today - Date.UTC(year, tet[0] - 1, tet[1])) / DAY_MS);
    if (days >= -TET_DAYS_BEFORE && days <= TET_DAYS_AFTER) return "tet";
  }
  return date.getMonth() === 11 ? "noel" : null;
}

export function activeSeason(choice: DecorChoice, date: Date): Season | null {
  if (choice === "off") return null;
  return choice === "auto" ? seasonOf(date) : choice;
}

export function parseDecorChoice(value: unknown): DecorChoice {
  return (DECOR_CHOICES as readonly unknown[]).includes(value) ? (value as DecorChoice) : "auto";
}

const listeners = new Set<() => void>();
/** Giữ lựa chọn trong phiên khi trình duyệt chặn lưu trữ. */
let unsaved: DecorChoice | null = null;

export function readDecorChoice(): DecorChoice {
  return unsaved ?? parseDecorChoice(readStoredValue(DECOR_STORAGE_KEY));
}

export function writeDecorChoice(choice: DecorChoice): void {
  unsaved = writeStoredValue(DECOR_STORAGE_KEY, choice) ? null : choice;
  listeners.forEach(listener => listener());
}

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

export function useSeason(): Season | null {
  return activeSeason(useDecorChoice(), new Date());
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
