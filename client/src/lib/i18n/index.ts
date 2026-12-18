import { adminWords } from "./admin";
import { alertsWords } from "./alerts";
import { bugReportWords } from "./bugReport";
import { dailyWords } from "./daily";
import { competitionWords } from "./competition";
import { commonWords } from "./common";
import { communityWords } from "./community";
import { historyWords } from "./history";
import { infoWords } from "./info";
import { learnWords } from "./learn";
import { playWords } from "./play";
import { privacyWords } from "./privacy";
import { termsWords } from "./terms";
import { legalWords } from "./legal";
import { contactWords } from "./contact";
import { profileWords } from "./profile";
import { roomsWords } from "./rooms";
import { settingsWords } from "./settings";
import { shellWords } from "./shell";
import { solverWords } from "./solver";
import { studyWords } from "./study";
import { videoWords } from "./video";
import { timerWords } from "./timer";
import { wcaWords } from "./wca";
import { welcomeWords } from "./welcome";
import { wcaExploreWords } from "./wcaExplore";
import { wcaLiveWords } from "./wcaLive";

export type Language = "vi" | "en";
export type WordPair = [string, string];
export type Dictionary = Record<string, WordPair>;
export type WordParams = Record<string, string | number>;
export type Translate = (key: string, params?: WordParams) => string;

/**
 * Từ điển nạp ngay khi mở app. Nội dung bài học của các lộ trình 2×2, 4×4 đến 7×7 và các event WCA khác
 * nằm trong `learnPack.ts`; trang Học tự nạp gói đó qua `registerWords` để lần tải đầu nhẹ hơn.
 */
export const words: Dictionary = {
  ...commonWords,
  ...alertsWords,
  ...bugReportWords,
  ...shellWords,
  ...welcomeWords,
  ...solverWords,
  ...studyWords,
  ...timerWords,
  ...historyWords,
  ...settingsWords,
  ...roomsWords,
  ...dailyWords,
  ...videoWords,
  ...profileWords,
  ...competitionWords,
  ...communityWords,
  ...adminWords,
  ...wcaWords,
  ...wcaExploreWords,
  ...wcaLiveWords,
  ...playWords,
  ...infoWords,
  ...privacyWords,
  ...termsWords,
  ...legalWords,
  ...contactWords,
  ...learnWords,
};

/** Gộp thêm một gói từ vào từ điển. Gọi lúc module được nạp, trước khi trang dùng các khoá đó. */
export function registerWords(pack: Dictionary): void {
  Object.assign(words, pack);
}

export function translate(language: Language, key: string, params?: WordParams): string {
  const entry = words[key];
  if (!entry) return key;
  const text = language === "vi" ? entry[0] : entry[1];
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}
