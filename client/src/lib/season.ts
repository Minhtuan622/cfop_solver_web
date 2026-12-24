/**
 * Trang trí theo mùa (Giáng sinh, Tết). Mặc định tự bật theo ngày trên máy; người dùng chọn hẳn một
 * bộ hoặc tắt trong Cài đặt. Đây là lựa chọn của từng máy, không đồng bộ theo tài khoản.
 * Người ở Việt Nam thấy đủ bộ, người nơi khác chỉ thấy các ngày lễ chung (xem `detectAudience`).
 */
import { useSyncExternalStore } from "react";
import { readStoredValue, writeStoredValue } from "./browserStorage";

export const SEASONS = [
  "noel",
  "newyear",
  "tet",
  "tetvalentine",
  "valentine",
  "womensday",
  "reunification",
  "labourday",
  "midautumn",
  "nationalday",
  "halloween",
  "vnwomensday",
  "teachersday",
] as const;
export type Season = (typeof SEASONS)[number];
export const DECOR_CHOICES = ["auto", ...SEASONS, "off"] as const;
export type DecorChoice = (typeof DECOR_CHOICES)[number];
export const DECOR_STORAGE_KEY = "cfop-season-decor";

/** Bộ ngày lễ: "vn" là đủ bộ theo lịch Việt Nam, "world" chỉ có các ngày lễ nhiều nước cùng biết. */
export type Audience = "vn" | "world";
export const REGION_CHOICES = ["auto", "vn", "world"] as const;
export type RegionChoice = (typeof REGION_CHOICES)[number];
export const REGION_STORAGE_KEY = "cfop-season-region";

const VIETNAM_TIME_ZONES = ["Asia/Ho_Chi_Minh", "Asia/Saigon", "Asia/Hanoi"];

/**
 * Đoán người dùng có ở Việt Nam hay quen lịch Việt Nam, chỉ từ múi giờ và ngôn ngữ, không xin vị trí.
 * Máy Windows ở Việt Nam hay báo múi giờ Bangkok nên phải xét thêm ngôn ngữ.
 */
export function detectAudience(timeZone: string, languages: readonly string[], uiLanguage: string): Audience {
  if (VIETNAM_TIME_ZONES.includes(timeZone) || uiLanguage === "vi") return "vn";
  return languages.some(tag => /^vi\b|-VN\b/i.test(tag)) ? "vn" : "world";
}

/** Bộ ngày lễ đoán được cho máy này, chưa tính lựa chọn trong Cài đặt. */
export function guessedAudience(uiLanguage: string): Audience {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? "";
  const languages = typeof navigator === "undefined" ? [] : navigator.languages ?? [navigator.language];
  return detectAudience(timeZone, languages, uiLanguage);
}

/** Mùng 1 Tết theo lịch Việt Nam, [tháng, ngày]. Hết bảng thì thêm năm mới (2030 lệch lịch Trung Quốc một ngày). */
export const TET_DAYS: Record<number, readonly [number, number]> = {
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

/** Tết âm mấy ngày quanh mùng 1 thì không nhường cho lễ nào khác. */
const TET_CORE_BEFORE = 3;
const TET_CORE_AFTER = 4;

/** Lễ theo ngày dương: [mùa, từ, đến], viết tháng * 100 + ngày. */
const FIXED_DAYS: readonly (readonly [Season, number, number])[] = [
  ["newyear", 1230, 1231],
  ["newyear", 101, 103],
  ["valentine", 212, 214],
  ["womensday", 306, 308],
  ["reunification", 428, 502],
  ["nationalday", 831, 903],
  ["vnwomensday", 1018, 1020],
  ["halloween", 1025, 1031],
  ["teachersday", 1117, 1120],
];

/** Ngoài Việt Nam: không có Tết âm, Trung thu và các ngày lễ riêng; 1/5 là Quốc tế Lao động. */
const WORLD_DAYS: readonly (readonly [Season, number, number])[] = [
  ["newyear", 1230, 1231],
  ["newyear", 101, 103],
  ["valentine", 212, 214],
  ["womensday", 306, 308],
  ["labourday", 430, 502],
  ["halloween", 1025, 1031],
];

/** Rằm tháng Tám theo lịch Việt Nam, [tháng, ngày]. */
const MID_AUTUMN_DAYS: Record<number, readonly [number, number]> = {
  2027: [9, 15],
  2028: [10, 3],
  2029: [9, 22],
  2030: [9, 12],
  2031: [10, 1],
  2032: [9, 19],
};
/** Bật một tuần trước rằm, hết ngày 16 âm. */
const MID_AUTUMN_DAYS_BEFORE = 7;
const MID_AUTUMN_DAYS_AFTER = 1;

/** Số ngày từ một mốc âm lịch của năm đó; null khi bảng chưa có năm. */
function daysFrom(table: Record<number, readonly [number, number]>, date: Date): number | null {
  const year = date.getFullYear();
  const mark = table[year];
  if (!mark) return null;
  return Math.round((Date.UTC(year, date.getMonth(), date.getDate()) - Date.UTC(year, mark[0] - 1, mark[1])) / DAY_MS);
}

/**
 * Mùa trang trí của một ngày theo giờ máy. Valentine rơi trong mùa Tết thì có bộ chung cho cả hai.
 * Còn lại thứ tự ưu tiên: mấy ngày chính của Tết, rồi lễ theo ngày, rồi phần còn lại của mùa Tết, cuối cùng là Giáng sinh trong tháng 12. Ngoài Việt Nam chỉ còn
 * các ngày lễ chung.
 */
export function seasonOf(date: Date, audience: Audience = "vn"): Season | null {
  const day = (date.getMonth() + 1) * 100 + date.getDate();
  const inRange = ([, from, to]: readonly [Season, number, number]) => day >= from && day <= to;
  const winter = date.getMonth() === 11 ? "noel" : null;
  if (audience === "world") return WORLD_DAYS.find(inRange)?.[0] ?? winter;
  const tet = daysFrom(TET_DAYS, date);
  const fixed = FIXED_DAYS.find(inRange);
  const tetSeason = tet !== null && tet >= -TET_DAYS_BEFORE && tet <= TET_DAYS_AFTER;
  if (tetSeason && fixed?.[0] === "valentine") return "tetvalentine";
  if (tet !== null && tet >= -TET_CORE_BEFORE && tet <= TET_CORE_AFTER) return "tet";
  if (fixed) return fixed[0];
  const moon = daysFrom(MID_AUTUMN_DAYS, date);
  if (moon !== null && moon >= -MID_AUTUMN_DAYS_BEFORE && moon <= MID_AUTUMN_DAYS_AFTER) return "midautumn";
  if (tetSeason) return "tet";
  return winter;
}

/** Năm của cái Tết hay năm mới sắp tới hoặc đang diễn ra: nửa cuối năm tính sang năm sau. */
export function upcomingYear(date: Date): number {
  return date.getFullYear() + (date.getMonth() >= 6 ? 1 : 0);
}

export function activeSeason(choice: DecorChoice, date: Date, audience: Audience = "vn"): Season | null {
  if (choice === "off") return null;
  return choice === "auto" ? seasonOf(date, audience) : choice;
}

export function parseRegionChoice(value: unknown): RegionChoice {
  return (REGION_CHOICES as readonly unknown[]).includes(value) ? (value as RegionChoice) : "auto";
}

export function parseDecorChoice(value: unknown): DecorChoice {
  return (DECOR_CHOICES as readonly unknown[]).includes(value) ? (value as DecorChoice) : "auto";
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
