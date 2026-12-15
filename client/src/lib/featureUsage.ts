import { readStoredValue, writeStoredValue } from "./browserStorage";

/** How often each part of the app is opened, so the home cube can put the most used doors first. Kept on this device only. */
export const FEATURE_USAGE_KEY = "cfop-feature-usage-v1";
/** A visit counts half as much after this many days, so the order follows what someone uses lately. */
const HALF_LIFE_DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;
/** Visits to the same feature closer than this count once (reloads, going back and forth). */
const REPEAT_GAP_MS = 10 * 60 * 1000;

type Usage = Record<string, { score: number; at: number }>;

function readUsage(): Usage {
  try {
    const raw = JSON.parse(readStoredValue(FEATURE_USAGE_KEY) ?? "{}") as unknown;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
    const usage: Usage = {};
    for (const [href, value] of Object.entries(raw as Record<string, unknown>)) {
      const item = value as { score?: unknown; at?: unknown } | null;
      if (item && typeof item.score === "number" && typeof item.at === "number" && Number.isFinite(item.score) && Number.isFinite(item.at)) {
        usage[href] = { score: item.score, at: item.at };
      }
    }
    return usage;
  } catch {
    return {};
  }
}

const decayed = (item: { score: number; at: number }, now: number) => item.score * 0.5 ** (Math.max(0, now - item.at) / DAY_MS / HALF_LIFE_DAYS);

/** The tracked feature a path belongs to: the longest of `features` that is the path or a parent of it. */
export function featureOfPath(path: string, features: readonly string[]): string | null {
  const clean = path.split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  let found: string | null = null;
  for (const feature of features) {
    if (feature === "/") continue;
    if ((clean === feature || clean.startsWith(`${feature}/`)) && (!found || feature.length > found.length)) found = feature;
  }
  return found;
}

/** Counts one visit to `feature`. */
export function recordFeatureVisit(feature: string, now = Date.now()) {
  const usage = readUsage();
  const current = usage[feature];
  if (current && now - current.at < REPEAT_GAP_MS) return;
  usage[feature] = { score: (current ? decayed(current, now) : 0) + 1, at: now };
  writeStoredValue(FEATURE_USAGE_KEY, JSON.stringify(usage));
}

/** Current score of each feature (0 when never opened). */
export function featureScores(now = Date.now()): Record<string, number> {
  const usage = readUsage();
  return Object.fromEntries(Object.entries(usage).map(([href, item]) => [href, decayed(item, now)]));
}

/** `items` with the most used first; ties and unused ones keep their given order. */
export function sortByUsage<T>(items: readonly T[], hrefOf: (item: T) => string, scores: Record<string, number>): T[] {
  return items
    .map((item, index) => ({ item, index, score: scores[hrefOf(item)] ?? 0 }))
    .sort((left, right) => right.score - left.score || left.index - right.index)
    .map(entry => entry.item);
}
