/** Shapes of the data derived from the WCA results export (stored as JSON snapshots, read by the WCA rankings tab). */
export const EXPORT_EVENT_IDS = [
  "333", "222", "444", "555", "666", "777", "333bf", "333fm", "333oh", "clock", "minx", "pyram", "skewb", "sq1", "444bf", "555bf", "333mbf", "fto",
] as const;
export type ExportEventId = (typeof EXPORT_EVENT_IDS)[number];
export type ExportRankType = "single" | "average";
/** "world", an ISO2 country code ("VN", "US", ...) or a WCA continent id ("_Asia"). */
export type ExportScope = "world" | (string & {});

export type ExportRankEntry = { rank: number; personId: string; name: string; countryIso2: string; best: number };
export type ExportRanking = { entries: ExportRankEntry[] };

export type ExportWrStep = { value: number; personId: string; name: string; competitionId: string; date: string };
export type ExportWrHistory = { steps: ExportWrStep[] };

export type ExportCountEntry = { personId: string; name: string; count: number };
export type ExportPodiumEntry = { personId: string; name: string; gold: number; silver: number; bronze: number };
export type ExportStandingNr = { eventId: string; type: ExportRankType; value: number; personId: string; name: string; competitionId: string; date: string };
export type ExportBigCompetition = { competitionId: string; date: string; count: number };
export type ExportVnStats = {
  mostCompetitions: ExportCountEntry[];
  mostNationalRecords: ExportCountEntry[];
  podiums: ExportPodiumEntry[];
  oldestNationalRecords: ExportStandingNr[];
  biggestCompetitions: ExportBigCompetition[];
};

export type ExportMeta = { exportDate: string; formatVersion: string; ingestedAt: number; scrambles?: boolean; countryRanks?: boolean; continentRanks?: boolean };

/** Official scrambles of one finished competition: events in WCA order, rounds in play order, groups A, B, ... */
export type ExportScrambleGroup = { id: string; scrambles: string[]; extras: string[] };
export type ExportScrambleRound = { roundTypeId: string; groups: ExportScrambleGroup[] };
export type ExportScrambleEvent = { eventId: string; rounds: ExportScrambleRound[] };
export type ExportCompetitionScrambles = { events: ExportScrambleEvent[] };

export const exportKeys = {
  meta: "meta",
  attempt: "attempt",
  ranking: (scope: ExportScope, eventId: string, type: ExportRankType) => `rank:${scope}:${eventId}:${type}`,
  wr: (eventId: string, type: ExportRankType) => `wr:${eventId}:${type}`,
  vnStats: "stats:VN",
  scrambles: (competitionId: string) => `scr:${competitionId}`,
} as const;
