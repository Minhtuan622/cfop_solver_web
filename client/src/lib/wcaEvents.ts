import type { Language, WordPair } from "./i18n";

const WCA_EVENT_NAMES: Record<string, WordPair> = {
  "222": ["2×2×2", "2×2×2"],
  "333": ["3×3×3", "3×3×3"],
  "444": ["4×4×4", "4×4×4"],
  "555": ["5×5×5", "5×5×5"],
  "666": ["6×6×6", "6×6×6"],
  "777": ["7×7×7", "7×7×7"],
  "333bf": ["3×3 BLD", "3×3 BLD"],
  "333fm": ["3×3 FMC", "3×3 FMC"],
  "333oh": ["3×3 OH", "3×3 OH"],
  clock: ["Clock", "Clock"],
  minx: ["Megaminx", "Megaminx"],
  pyram: ["Pyraminx", "Pyraminx"],
  skewb: ["Skewb", "Skewb"],
  sq1: ["Square-1", "Square-1"],
  "444bf": ["4×4 BLD", "4×4 BLD"],
  "555bf": ["5×5 BLD", "5×5 BLD"],
  "333mbf": ["3×3 Multi-BLD", "3×3 Multi-BLD"],
  fto: ["FTO", "FTO"],
};

const WCA_EVENT_SHORT_NAMES: Record<string, WordPair> = {
  "222": ["2×2", "2×2"],
  "333": ["3×3", "3×3"],
  "444": ["4×4", "4×4"],
  "555": ["5×5", "5×5"],
  "666": ["6×6", "6×6"],
  "777": ["7×7", "7×7"],
  "333bf": ["3BLD", "3BLD"],
  "333fm": ["FMC", "FMC"],
  "333oh": ["OH", "OH"],
  clock: ["Clock", "Clock"],
  minx: ["Mega", "Mega"],
  pyram: ["Pyra", "Pyra"],
  skewb: ["Skewb", "Skewb"],
  sq1: ["SQ1", "SQ1"],
  "444bf": ["4BLD", "4BLD"],
  "555bf": ["5BLD", "5BLD"],
  "333mbf": ["MBLD", "MBLD"],
  fto: ["FTO", "FTO"],
};

export function wcaEventName(eventId: string, language: Language) {
  const pair = WCA_EVENT_NAMES[eventId];
  if (!pair) return eventId.toUpperCase();
  return language === "vi" ? pair[0] : pair[1];
}

export function wcaEventShortName(eventId: string, language: Language) {
  const pair = WCA_EVENT_SHORT_NAMES[eventId];
  if (!pair) return eventId.toUpperCase();
  return language === "vi" ? pair[0] : pair[1];
}
