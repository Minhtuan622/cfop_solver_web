import { effectiveTime, type SolveHistoryEntry } from "@/lib/solveHistory";
import { competitiveEntries, type SolveSession } from "@/lib/solveSessions";
import {
  isTimerEventId,
  normalizeTimerEventId,
  type TimerEventId,
} from "@/lib/timerEvents";
import { toCentis, wcaAverage, wcaMean } from "@shared/wcaAverage";

/** Ít hơn chừng này lượt gần đây thì không đoán: con số sẽ chỉ là may rủi. */
export const FORECAST_MIN_SOLVES = 12;
export const FORECAST_MAX_SOLVES = 100;
export const FORECAST_MAX_AGE_DAYS = 90;
const ITERATIONS = 8000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** FMC và MBLD tính kết quả khác hẳn, đồng hồ luyện không đoán được. */
export function forecastEvents(eventIds: readonly string[]): TimerEventId[] {
  return eventIds.filter(
    (id): id is TimerEventId =>
      isTimerEventId(id) && id !== "333fm" && id !== "333mbf"
  );
}

/** Thời gian (ms, null là DNF) của các lượt luyện gần đây; phiên luyện case không tính. */
export function practiceSample(
  entries: readonly SolveHistoryEntry[],
  sessions: readonly SolveSession[],
  eventId: TimerEventId,
  now: number
): (number | null)[] {
  const oldest = now - FORECAST_MAX_AGE_DAYS * DAY_MS;
  return competitiveEntries(entries, sessions)
    .filter(
      entry =>
        normalizeTimerEventId(entry.eventId) === eventId &&
        entry.createdAt >= oldest
    )
    .sort((left, right) => right.createdAt - left.createdAt)
    .slice(0, FORECAST_MAX_SOLVES)
    .map(effectiveTime);
}

export type ForecastRound = {
  format: string;
  cutoff: { attempts: number; centiseconds: number } | null;
  timeLimitCentiseconds: number | null;
  timeLimitCumulative: boolean;
};

/** Thể thức thường gặp, dùng khi giải chưa công bố các vòng. */
export function usualRound(eventId: string): ForecastRound {
  const format = eventId.endsWith("bf")
    ? "3"
    : eventId === "666" || eventId === "777"
      ? "m"
      : "a";
  return {
    format,
    cutoff: null,
    timeLimitCentiseconds: null,
    timeLimitCumulative: false,
  };
}

const ATTEMPTS: Record<string, number> = {
  "1": 1,
  "2": 2,
  "3": 3,
  "5": 5,
  m: 3,
  a: 5,
};

/** Mọi thời gian trả về đều là phần trăm giây, như số liệu của WCA. */
export type Forecast = {
  /** Xác suất (0–1); null khi vòng không có cutoff. */
  passCutoff: number | null;
  /** null khi chưa biết PB chính thức. */
  singlePb: number | null;
  averagePb: number | null;
  typicalSingle: number | null;
  /** Trung vị của riêng những lần thi thử có average; đọc kèm validAverage. */
  typicalAverage: number | null;
  /** Xác suất có được average; null khi thể thức không tính average. */
  validAverage: number | null;
  /** Số lượt không DNF trong mẫu. */
  validSample: number;
  /** null khi không có psych sheet để so. */
  rank: { high: number; mid: number; low: number; total: number } | null;
};

export type ForecastInput = {
  sample: readonly (number | null)[];
  round: ForecastRound;
  /** 0.05 = đi thi chậm hơn ở nhà 5%. */
  slowdown: number;
  pbSingle: number | null;
  pbAverage: number | null;
  /** PB (phần trăm giây, null là chưa có) của những người đăng ký khác. */
  rivals: readonly (number | null)[] | null;
  rankBy: "single" | "average";
};

// Số ngẫu nhiên có hạt giống cố định, để mở lại trang không thấy con số nhảy lung tung.
function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

const quantile = (sorted: readonly number[], at: number) =>
  sorted[Math.min(sorted.length - 1, Math.floor(at * sorted.length))];

function countBelow(sorted: readonly number[], value: number) {
  let low = 0;
  let high = sorted.length;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (sorted[mid] < value) low = mid + 1;
    else high = mid;
  }
  return low;
}

/** Thi thử vòng 1 nhiều lần bằng cách bốc lại các lượt luyện; chưa đủ lượt thì trả về null. */
export function simulateForecast(input: ForecastInput): Forecast | null {
  const { sample, round, slowdown, pbSingle, pbAverage, rivals, rankBy } =
    input;
  if (sample.length < FORECAST_MIN_SOLVES) return null;
  const attempts = ATTEMPTS[round.format] ?? 5;
  const hasAverage = round.format === "a" || round.format === "m";
  const cutoff = round.cutoff;
  const limit = round.timeLimitCentiseconds;
  const random = seeded(20270101);
  const singles: number[] = [];
  const averages: number[] = [];
  const results: number[] = [];
  let passed = 0;
  let singleBeaten = 0;
  let averageBeaten = 0;

  for (let run = 0; run < ITERATIONS; run += 1) {
    const values: (number | null)[] = [];
    let used = 0;
    let madeCutoff = !cutoff;
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      const raw = sample[Math.floor(random() * sample.length)];
      let time = raw === null ? null : raw * (1 + slowdown);
      if (limit !== null) {
        // Giới hạn cộng dồn: hết quỹ giờ thì các lượt sau đều DNF.
        used = round.timeLimitCumulative
          ? used + toCentis(time ?? 0)
          : toCentis(time ?? 0);
        if (used >= limit) time = null;
      }
      values.push(time);
      if (
        cutoff &&
        time !== null &&
        attempt < cutoff.attempts &&
        toCentis(time) < cutoff.centiseconds
      )
        madeCutoff = true;
      if (!madeCutoff && cutoff && attempt + 1 >= cutoff.attempts) break;
    }
    if (madeCutoff) passed += 1;
    const best = Math.min(
      ...values.map(value => (value === null ? Infinity : toCentis(value)))
    );
    let average = Infinity;
    if (hasAverage && values.length === attempts) {
      const valid = values.filter((value): value is number => value !== null);
      const mean =
        round.format === "a"
          ? wcaAverage(values)
          : valid.length === attempts
            ? wcaMean(valid)
            : null;
      if (mean !== null) average = toCentis(mean);
    }
    singles.push(best);
    if (average !== Infinity) averages.push(average);
    results.push(rankBy === "average" && hasAverage ? average : best);
    if (pbSingle !== null && best < pbSingle) singleBeaten += 1;
    if (pbAverage !== null && average < pbAverage) averageBeaten += 1;
  }

  singles.sort((left, right) => left - right);
  averages.sort((left, right) => left - right);
  results.sort((left, right) => left - right);
  const finite = (value: number | undefined) =>
    value === undefined || value === Infinity ? null : value;

  let rank: Forecast["rank"] = null;
  if (rivals && rivals.length > 0) {
    const sorted = rivals
      .map(value => value ?? Infinity)
      .sort((left, right) => left - right);
    // Kết quả càng nhỏ hạng càng cao, nên lấy phân vị của kết quả là lấy luôn phân vị của hạng.
    const at = (position: number) =>
      1 + countBelow(sorted, quantile(results, position));
    if (quantile(results, 0.5) !== Infinity)
      rank = {
        high: at(0.2),
        mid: at(0.5),
        low: at(0.8),
        total: sorted.length + 1,
      };
  }

  return {
    passCutoff: cutoff ? passed / ITERATIONS : null,
    singlePb: pbSingle === null ? null : singleBeaten / ITERATIONS,
    averagePb:
      pbAverage === null || !hasAverage ? null : averageBeaten / ITERATIONS,
    typicalSingle: finite(quantile(singles, 0.5)),
    typicalAverage: finite(quantile(averages, 0.5)),
    validAverage: hasAverage ? averages.length / ITERATIONS : null,
    validSample: sample.filter(value => value !== null).length,
    rank,
  };
}

/** Mẫu quá ít lượt tính được, hoặc hơn 30% là DNF. Trượt cutoff không tính. */
export function lowConfidence(forecast: Forecast, sampleSize: number): boolean {
  return (
    forecast.validSample < FORECAST_MIN_SOLVES ||
    forecast.validSample < sampleSize * 0.7
  );
}

/** Không bao giờ ghi 0% hay 100%: ước tính thì không chắc tuyệt đối. */
export function formatChance(value: number): string {
  if (value < 0.01) return "<1%";
  if (value > 0.99) return ">99%";
  return `${Math.round(value * 100)}%`;
}
