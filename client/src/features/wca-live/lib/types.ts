export type LiveRecordTag = "WR" | "CR" | "NR";

export type LiveResultRow = {
  position: number;
  name: string;
  attempts: (string | null)[];
  average: string | null;
  advancing: boolean;
  record: LiveRecordTag | null;
  personalBest: boolean;
  fresh: boolean;
};

export type LiveRound = {
  id: string;
  eventLabel: string;
  roundLabel: string;
  status: "live" | "done" | "upcoming";
  startsAt: string;
  rows: LiveResultRow[];
};

export type LiveCompetition = {
  id: string;
  name: string;
  city: string;
  country: string;
  dayLabel: string;
  currentRound: string;
  competitors: number;
  rounds: LiveRound[];
};
