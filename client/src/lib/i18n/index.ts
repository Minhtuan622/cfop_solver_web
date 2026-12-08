import { alertsWords } from "./alerts";
import { bugReportWords } from "./bugReport";
import { dailyWords } from "./daily";
import { competitionWords } from "./competition";
import { commonWords } from "./common";
import { historyWords } from "./history";
import { infoWords } from "./info";
import { learnWords } from "./learn";
import { learnFiveWords } from "./learn5x5";
import { learnSixWords } from "./learn6x6";
import { learnSevenWords } from "./learn7x7";
import { learnEventWords } from "./learnEvents";
import { learnTrackWords } from "./learnTracks";
import { playWords } from "./play";
import { privacyWords } from "./privacy";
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
  ...wcaWords,
  ...wcaExploreWords,
  ...wcaLiveWords,
  ...playWords,
  ...infoWords,
  ...privacyWords,
  ...learnWords,
  ...learnTrackWords,
  ...learnEventWords,
  ...learnFiveWords,
  ...learnSixWords,
  ...learnSevenWords,
};

export function translate(language: Language, key: string, params?: WordParams): string {
  const entry = words[key];
  if (!entry) return key;
  const text = language === "vi" ? entry[0] : entry[1];
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}
