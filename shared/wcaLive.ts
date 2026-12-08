export type WcaLiveRecordTag = "WR" | "CR" | "NR";

export type WcaLiveRow = {
  position: number;
  name: string;
  attempts: (string | null)[];
  average: string | null;
  record: WcaLiveRecordTag | null;
};

export type WcaLiveRound = {
  id: string;
  eventId: string;
  eventName: string;
  number: number;
  status: "live" | "done" | "upcoming";
};

export type WcaLiveCompetitionSummary = {
  id: string;
  name: string;
  city: string;
  country: string;
  countryIso2: string;
  startDate: string;
  endDate: string;
  dayIndex: number;
  dayCount: number;
};

export type WcaLiveCompetitionDetail = {
  id: string;
  name: string;
  rounds: WcaLiveRound[];
};

export type WcaLiveRoundResults = {
  roundId: string;
  rows: WcaLiveRow[];
  updatedAt: string;
};

const pad = (value: number) => String(value).padStart(2, "0");

/** Centiseconds → "1:02.34" / "7.14". Negative values are DNF/DNS, zero is a skipped attempt. */
export function formatCentiseconds(value: number | null | undefined): string | null {
  if (value === null || value === undefined || value === 0) return null;
  if (value === -1) return "DNF";
  if (value === -2) return "DNS";
  if (value < 0) return null;
  const minutes = Math.floor(value / 6000);
  const seconds = Math.floor((value % 6000) / 100);
  const hundredths = value % 100;
  return minutes > 0 ? `${minutes}:${pad(seconds)}.${pad(hundredths)}` : `${seconds}.${pad(hundredths)}`;
}

/** Multi-BLD packs DDTTTTTMM: difference, seconds, missed. */
export function formatMultiBld(value: number | null | undefined): string | null {
  if (value === null || value === undefined || value === 0) return null;
  if (value === -1) return "DNF";
  if (value === -2) return "DNS";
  if (value < 0) return null;
  const difference = 99 - Math.floor(value / 10_000_000);
  const seconds = Math.floor(value / 100) % 100_000;
  const missed = value % 100;
  const solved = difference + missed;
  const attempted = solved + missed;
  const clock = seconds === 99_999 ? "?" : `${Math.floor(seconds / 60)}:${pad(seconds % 60)}`;
  return `${solved}/${attempted} ${clock}`;
}

export function formatLiveResult(eventId: string, value: number | null | undefined, kind: "single" | "average"): string | null {
  if (eventId === "333mbf") return kind === "single" ? formatMultiBld(value) : null;
  if (eventId === "333fm") {
    if (value === null || value === undefined || value === 0) return null;
    if (value === -1) return "DNF";
    if (value === -2) return "DNS";
    if (value < 0) return null;
    return kind === "average" ? (value / 100).toFixed(2) : String(value);
  }
  return formatCentiseconds(value);
}
