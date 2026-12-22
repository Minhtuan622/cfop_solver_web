import { meanOfCentis, toCentis, trimCount, wcaAverage, wcaMean } from "@shared/wcaAverage";
import { effectiveTime, type SolveHistoryEntry } from "./solveHistory";
import { compareMultiBlindResults, multiBlindResult } from "./multiBlind";

export const RECORD_WINDOWS = [5, 12, 50, 100] as const;
export type PersonalRecordKey = "single" | `ao${(typeof RECORD_WINDOWS)[number]}`;
export type PersonalRecord = { key: PersonalRecordKey; value: number };
export type TimerMetricKey = "pb" | `ao${(typeof RECORD_WINDOWS)[number]}` | "mo3" | "total";
export type AverageExclusion = "best" | "worst";
export type MetricEvidence = { entries: SolveHistoryEntry[]; value: number | null | undefined; exclusions: Record<string, AverageExclusion> };

function multiBlindCandidate(entry: SolveHistoryEntry) {
  const time = effectiveTime(entry);
  if (!entry.multiBlind || time === null) return null;
  const result = multiBlindResult(entry.multiBlind, time);
  return result.valid ? { entry, time, result } : null;
}

function bestMultiBlind(entries: SolveHistoryEntry[]) {
  return entries.flatMap((entry) => {
    const candidate = multiBlindCandidate(entry);
    return candidate ? [candidate] : [];
  }).sort((left, right) => compareMultiBlindResults(left.result, right.result, left.time, right.time))[0];
}

export function rollingAverage(sample: SolveHistoryEntry[]) {
  return wcaAverage(sample.map(effectiveTime));
}

/** Mo3 kiểu WCA: trung bình đủ ba lượt, có một DNF là cả Mo3 DNF (null). */
export function meanOfThree(sample: SolveHistoryEntry[]) {
  if (sample.length !== 3) return undefined;
  const values = sample.map(effectiveTime);
  if (values.some(value => value === null)) return null;
  return wcaMean(values as number[]);
}

function lowerBound(sorted: readonly number[], value: number) {
  let low = 0;
  let high = sorted.length;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (sorted[mid] < value) low = mid + 1;
    else high = mid;
  }
  return low;
}

/**
 * wcaAverage của mọi cửa sổ size giá trị liên tiếp: kết quả thứ i là trung bình của values[i..i+size-1], null là DNF.
 * Trượt cửa sổ thay vì sắp xếp lại từng cửa sổ, nên lịch sử cả chục nghìn lượt vẫn tính nhanh.
 */
export function slidingAverages(values: readonly (number | null)[], size: number): (number | null)[] {
  if (size < 1 || values.length < size) return [];
  if (size < 3) {
    return Array.from({ length: values.length - size + 1 }, () => null);
  }
  const trim = trimCount(size);
  const centis = values.map(value => (value === null ? null : toCentis(value)));
  const result: (number | null)[] = [];
  const sorted: number[] = [];
  let sum = 0;
  let dnf = 0;
  for (let index = 0; index < centis.length; index += 1) {
    const added = centis[index];
    if (added === null) dnf += 1;
    else {
      sorted.splice(lowerBound(sorted, added), 0, added);
      sum += added;
    }
    if (index >= size) {
      const removed = centis[index - size];
      if (removed === null) dnf -= 1;
      else {
        sorted.splice(lowerBound(sorted, removed), 1);
        sum -= removed;
      }
    }
    if (index < size - 1) continue;
    if (dnf > trim) {
      result.push(null);
      continue;
    }
    // DNF đã chiếm sẵn chỗ trong phần chậm nhất bị bỏ.
    let counted = sum;
    for (let low = 0; low < trim; low += 1) counted -= sorted[low];
    for (let high = 0; high < trim - dnf; high += 1) counted -= sorted[sorted.length - 1 - high];
    result.push(meanOfCentis(counted, size - 2 * trim));
  }
  return result;
}

export function bestRollingAverage(entries: SolveHistoryEntry[], windowSize: number) {
  let best: number | undefined;
  for (const value of slidingAverages(entries.map(effectiveTime), windowSize)) {
    if (value !== null && (best === undefined || value < best)) best = value;
  }
  return best;
}

function averageExclusions(sample: SolveHistoryEntry[]): Record<string, AverageExclusion> {
  const trim = trimCount(sample.length);
  if (sample.filter(entry => effectiveTime(entry) === null).length > trim) return {};
  const ordered = [...sample].sort((left, right) => (effectiveTime(left) ?? Infinity) - (effectiveTime(right) ?? Infinity));
  return Object.fromEntries([
    ...ordered.slice(0, trim).map(entry => [entry.id, "best" as const]),
    ...ordered.slice(-trim).map(entry => [entry.id, "worst" as const]),
  ]);
}

export function metricEvidence(entries: SolveHistoryEntry[], key: TimerMetricKey): MetricEvidence {
  if (key === "total") return { entries, value: entries.length, exclusions: {} };
  if (key === "pb") {
    const multiBlind = bestMultiBlind(entries);
    if (multiBlind) return { entries: [multiBlind.entry], value: multiBlind.result.score, exclusions: {} };
    const valid = entries.filter((entry) => effectiveTime(entry) !== null);
    const best = valid.reduce<SolveHistoryEntry | undefined>((current, entry) => !current || (effectiveTime(entry) ?? Infinity) < (effectiveTime(current) ?? Infinity) ? entry : current, undefined);
    return { entries: best ? [best] : [], value: best ? effectiveTime(best) : undefined, exclusions: {} };
  }
  if (key === "mo3") {
    const window = entries.slice(0, 3);
    const value = meanOfThree(window);
    return { entries: value === undefined ? [] : window, value, exclusions: {} };
  }
  const size = Number(key.slice(2));
  const window = entries.slice(0, size);
  const hasWindow = window.length === size;
  return { entries: hasWindow ? window : [], value: hasWindow ? rollingAverage(window) : undefined, exclusions: hasWindow ? averageExclusions(window) : {} };
}

export function detectPersonalRecords(previousEntries: SolveHistoryEntry[], newEntry: SolveHistoryEntry[]): PersonalRecord[];
export function detectPersonalRecords(previousEntries: SolveHistoryEntry[], newEntry: SolveHistoryEntry): PersonalRecord[];
export function detectPersonalRecords(previousEntries: SolveHistoryEntry[], newEntry: SolveHistoryEntry | SolveHistoryEntry[]) {
  const entry = Array.isArray(newEntry) ? newEntry[0] : newEntry;
  if (!entry) return [];
  const records: PersonalRecord[] = [];
  const multiBlind = multiBlindCandidate(entry);
  if (multiBlind) {
    const prior = bestMultiBlind(previousEntries);
    if (!prior || compareMultiBlindResults(multiBlind.result, prior.result, multiBlind.time, prior.time) < 0) records.push({ key: "single", value: multiBlind.result.score });
    return records;
  }
  const single = effectiveTime(entry);
  let previousBest = Number.POSITIVE_INFINITY;
  for (const previous of previousEntries) {
    const time = effectiveTime(previous);
    if (time !== null && time < previousBest) previousBest = time;
  }
  if (single !== null && single < previousBest) records.push({ key: "single", value: single });

  for (const windowSize of RECORD_WINDOWS) {
    if (previousEntries.length + 1 < windowSize) continue;
    const candidate = rollingAverage([entry, ...previousEntries].slice(0, windowSize));
    if (candidate === null) continue;
    const priorBest = bestRollingAverage(previousEntries, windowSize);
    if (priorBest === undefined || candidate < priorBest) records.push({ key: `ao${windowSize}` as PersonalRecordKey, value: candidate });
  }
  return records;
}
