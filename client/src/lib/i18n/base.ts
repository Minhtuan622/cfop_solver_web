import { adminWords } from "./admin";
import { alertsWords } from "./alerts";
import { awardsWords } from "./awards";
import { podiumWords } from "./podium";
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
import { coachWords } from "./coach";
import { cubesWords } from "./cubes";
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
import { toolsWords } from "./tools";

import type { Dictionary, Language } from "./index";

/**
 * Chữ nạp ngay khi mở app, mỗi khoá một cặp [Việt, Anh].
 * Bản build thay cả file này (xem `vitePluginWordsPerLanguage` trong vite.config.ts): `baseWords` để trống,
 * còn `loaders` nạp riêng bảng chữ của từng ngôn ngữ. Dev và test dùng nguyên file.
 */
export const baseWords: Dictionary = {
  ...commonWords,
  ...alertsWords,
  ...awardsWords,
  ...podiumWords,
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
  ...cubesWords,
  ...coachWords,
  ...learnWords,
  ...toolsWords,
};

export const loaders: Partial<Record<Language, () => Promise<{ default: Record<string, string> }>>> = {};
