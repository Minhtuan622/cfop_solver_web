/**
 * Chạy ngay trong <head> (vite.config.ts gói thành script nội tuyến): đặt màu dịp lễ từ khung hình đầu,
 * để tải lại trang không hiện giấy ấm rồi mới đổi sang màu lễ. Chạy sau script đặt sáng tối và ngôn ngữ.
 */
import {
  DECOR_STORAGE_KEY,
  REGION_STORAGE_KEY,
  activeSeason,
  detectAudience,
  parseDecorChoice,
  parseRegionChoice,
} from "../lib/seasonCalendar";

function stored(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

try {
  const region = parseRegionChoice(stored(REGION_STORAGE_KEY));
  const audience = region === "auto"
    ? detectAudience(
        Intl.DateTimeFormat().resolvedOptions().timeZone ?? "",
        navigator.languages ?? [navigator.language],
        document.documentElement.lang,
      )
    : region;
  const season = activeSeason(parseDecorChoice(stored(DECOR_STORAGE_KEY)), new Date(), audience);
  if (season) document.documentElement.dataset.season = season;
} catch {
  // Không đoán được thì app đặt sau như cũ.
}
