/** WCA Live tags: WR, continental (ER, NAR, AsR…), NR and PR. */
export type WcaLiveRecordTag = string;

export type WcaLiveAttemptMark = "best" | "worst" | null;

export type WcaLiveAttempt = { text: string | null; mark: WcaLiveAttemptMark };

export type WcaLiveRow = {
  /** null until the competitor has a result in this round. */
  position: number | null;
  name: string;
  /** Người thi lần đầu chưa có WCA ID. */
  wcaId?: string;
  countryIso2: string | null;
  attempts: WcaLiveAttempt[];
  average: string | null;
  best: string | null;
  singleRecord: WcaLiveRecordTag | null;
  averageRecord: WcaLiveRecordTag | null;
  advancing: boolean;
  advancingQuestionable: boolean;
};

export type WcaLiveRound = {
  id: string;
  eventId: string;
  eventName: string;
  number: number;
  status: "live" | "done" | "upcoming";
  /** Scheduled start (UTC ISO) from the WCA schedule, null when the schedule has no slot for it. */
  startsAt: string | null;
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
  /** IANA zone of the competition venue, used to show schedule times. */
  timezone: string | null;
  /** Rounds in schedule order (unscheduled rounds last, in event order). */
  rounds: WcaLiveRound[];
};

/** Orders rounds by scheduled start; rounds without a slot keep their original relative order at the end. */
export function sortRoundsBySchedule<T extends { startsAt: string | null }>(rounds: T[]): T[] {
  return rounds
    .map((round, index) => ({ round, index }))
    .sort((a, b) => {
      const left = a.round.startsAt ? Date.parse(a.round.startsAt) : Number.POSITIVE_INFINITY;
      const right = b.round.startsAt ? Date.parse(b.round.startsAt) : Number.POSITIVE_INFINITY;
      if (left !== right) return left < right ? -1 : 1;
      return a.index - b.index;
    })
    .map(entry => entry.round);
}

export type WcaLiveRoundResults = {
  roundId: string;
  /** Attempts in the round format (5 for Ao5, 3 for Mo3/Bo3…). */
  attemptCount: number;
  /** Which stat ranks the round; it is shown first, like WCA Live. */
  sortBy: "average" | "best";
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

const rankValue = (value: number) => (value > 0 ? value : Number.POSITIVE_INFINITY);

/**
 * Average of 5: the best and worst attempts are dropped before averaging.
 * Returns their indexes once all five attempts are in; DNF/DNS count as worst.
 * Mean-of-3 rounds drop nothing, so they get no marks.
 */
export function trimmedAttemptIndexes(values: Array<number | null | undefined>): { best: number; worst: number } | null {
  const done = values.slice(0, 5);
  if (done.length !== 5 || done.some(value => value === null || value === undefined || value === 0)) return null;
  const ranks = done.map(value => rankValue(value as number));
  let best = 0;
  let worst = 0;
  ranks.forEach((rank, index) => {
    if (rank < ranks[best]) best = index;
    if (rank > ranks[worst]) worst = index;
  });
  if (best === worst) worst = best === 4 ? 3 : 4;
  return { best, worst };
}

/** World/continental/national records get a coloured tag; PR is shown quietly. */
export function recordTone(tag: string): "world" | "continental" | "national" | "personal" {
  if (tag === "WR") return "world";
  if (tag === "NR") return "national";
  if (tag === "PR") return "personal";
  return "continental";
}
