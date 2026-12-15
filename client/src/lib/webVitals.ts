import { scrubErrorMessage, telemetryRoute, type VitalName } from "../../../shared/telemetry";

export type TelemetryReport =
  | { kind: "vital"; route: string; name: VitalName; value: number; mobile: boolean }
  | { kind: "error"; route: string; message: string };

type Send = (report: TelemetryReport) => void;

const SAMPLE_RATE = 0.2;
const MAX_ERRORS_PER_SESSION = 5;

export function telemetryAllowed(): boolean {
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  return !(nav.doNotTrack === "1" || nav.globalPrivacyControl === true);
}

function observe(type: string, callback: (entries: PerformanceEntryList) => void, options: PerformanceObserverInit = {}) {
  try {
    if (!PerformanceObserver.supportedEntryTypes?.includes(type)) return null;
    const observer = new PerformanceObserver(list => callback(list.getEntries()));
    observer.observe({ type, buffered: true, ...options });
    return observer;
  } catch {
    return null;
  }
}

// Collects Core Web Vitals with PerformanceObserver (no library) and flushes them once,
// when the page is hidden, so every metric reaches its final value.
export function startWebVitals(send: Send, random: () => number = Math.random) {
  if (!telemetryAllowed() || random() >= SAMPLE_RATE) return;
  const route = telemetryRoute(window.location.pathname);
  const mobile = window.matchMedia?.("(max-width: 767px)").matches ?? false;
  const values: Partial<Record<VitalName, number>> = {};

  observe("largest-contentful-paint", entries => {
    const last = entries.at(-1);
    if (last) values.LCP = last.startTime;
  });
  observe("paint", entries => {
    const paint = entries.find(entry => entry.name === "first-contentful-paint");
    if (paint) values.FCP = paint.startTime;
  });
  let cls = 0;
  let session = 0;
  let sessionStart = 0;
  let lastShift = 0;
  observe("layout-shift", entries => {
    for (const entry of entries as unknown as Array<{ value: number; startTime: number; hadRecentInput: boolean }>) {
      if (entry.hadRecentInput) continue;
      if (session && entry.startTime - lastShift < 1000 && entry.startTime - sessionStart < 5000) session += entry.value;
      else {
        session = entry.value;
        sessionStart = entry.startTime;
      }
      lastShift = entry.startTime;
      cls = Math.max(cls, session);
      values.CLS = cls;
    }
  });
  observe(
    "event",
    entries => {
      for (const entry of entries) {
        if (entry.duration > (values.INP ?? 0)) values.INP = entry.duration;
      }
    },
    { durationThreshold: 40 } as PerformanceObserverInit
  );
  const nav = performance.getEntriesByType?.("navigation")[0] as PerformanceNavigationTiming | undefined;
  if (nav) values.TTFB = nav.responseStart;

  let sent = false;
  const flush = () => {
    if (sent || document.visibilityState !== "hidden") return;
    sent = true;
    for (const [name, value] of Object.entries(values) as Array<[VitalName, number]>) {
      send({ kind: "vital", route, name, value: Math.round(value * 1000) / 1000, mobile });
    }
  };
  document.addEventListener("visibilitychange", flush);
  window.addEventListener("pagehide", flush);
}

// Lỗi do trình duyệt trong app chèn script của họ vào trang (Zalo chẳng hạn),
// không đến từ code của mình nên bỏ qua cho telemetry đỡ nhiễu.
const IN_APP_BROWSER_NOISE = [/\bzaloJSV2\b/];

export function isInAppBrowserNoise(message: string) {
  return IN_APP_BROWSER_NOISE.some(pattern => pattern.test(message));
}

export function startErrorReports(send: Send) {
  if (!telemetryAllowed()) return;
  let count = 0;
  const report = (message: string) => {
    if (count >= MAX_ERRORS_PER_SESSION || !message || isInAppBrowserNoise(message)) return;
    count += 1;
    send({ kind: "error", route: telemetryRoute(window.location.pathname), message: scrubErrorMessage(message) });
  };
  window.addEventListener("error", event => {
    if (event.message && event.message !== "Script error.") report(event.message);
  });
  window.addEventListener("unhandledrejection", event => {
    const reason = event.reason as { message?: string } | undefined;
    report(reason?.message ?? String(event.reason));
  });
}
