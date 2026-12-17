export const VITAL_NAMES = ["LCP", "CLS", "INP", "FCP", "TTFB"] as const;
export type VitalName = (typeof VITAL_NAMES)[number];

export type VitalRating = "good" | "needs-improvement" | "poor";

// Thresholds published by web.dev (good / poor boundary); CLS is unitless, the rest are milliseconds.
const THRESHOLDS: Record<VitalName, readonly [number, number]> = {
  LCP: [2500, 4000],
  CLS: [0.1, 0.25],
  INP: [200, 500],
  FCP: [1800, 3000],
  TTFB: [800, 1800],
};

export function rateVital(name: VitalName, value: number): VitalRating {
  const [good, poor] = THRESHOLDS[name];
  if (value <= good) return "good";
  return value <= poor ? "needs-improvement" : "poor";
}

// Only the first path segment is kept so room codes or WCA IDs never leave the browser.
export function telemetryRoute(pathname: string): string {
  const first = pathname.split("/").filter(Boolean)[0];
  return first ? `/${first.slice(0, 32).toLowerCase().replace(/[^a-z0-9-]/g, "")}` : "/";
}

// Drops URLs, query strings and long digit runs from an error message before it is reported.
export function scrubErrorMessage(message: string): string {
  return message
    .replace(/https?:\/\/\S+/g, "<url>")
    .replace(/\b[\w.+-]+@[\w-]+\.[\w.-]+\b/g, "<email>")
    .replace(/\d{6,}/g, "<n>")
    .slice(0, 200);
}

const MASKED_SECOND_SEGMENT: Record<string, readonly string[]> = {
  learn: ["*"],
  guide: ["*"],
  wca: ["compare", "persons", "competitions", "live"],
  competition: ["player"],
};

// Path reported to page-view analytics: two segments at most, and any id after them (room codes,
// WCA IDs, account ids) replaced by `:id`, so no visitor or room can be told apart.
export function analyticsPath(pathname: string): string {
  const clean = pathname.split(/[?#]/)[0];
  const segments = clean.split("/").filter(Boolean);
  const first = telemetryRoute(clean);
  if (segments.length < 2) return first;
  const allowed = MASKED_SECOND_SEGMENT[first.slice(1)];
  const second = segments[1].slice(0, 32).toLowerCase().replace(/[^a-z0-9-]/g, "");
  if (!allowed || !(allowed.includes("*") || allowed.includes(second))) {
    return `${first}/:id`;
  }
  return segments.length > 2 ? `${first}/${second}/:id` : `${first}/${second}`;
}
