import { getHeapStatistics } from "node:v8";
import { readWcaExportSnapshot, replaceWcaExportSnapshots } from "../../db/wcaExport";
import { exportKeys, type ExportMeta } from "../../../shared/wcaExport";
import { ingestExportZip } from "./ingest";

const EXPORT_INFO_URL = "https://www.worldcubeassociation.org/api/v0/export/public";
const CHECK_INTERVAL_MS = 12 * 60 * 60 * 1000;
const MIN_GAP_MS = 2 * 24 * 60 * 60 * 1000;
const DOWNLOAD_TIMEOUT_MS = 30 * 60 * 1000;

type ExportInfo = { export_date?: string; export_version?: string; tsv_url?: string };

export type ExportJobDeps = {
  fetchInfo: () => Promise<ExportInfo>;
  download: (url: string) => AsyncIterable<Uint8Array>;
  readMeta: () => Promise<ExportMeta | null>;
  save: (snapshots: ReadonlyMap<string, unknown>, exportDate: string, now: number) => Promise<void>;
  now: () => number;
};

async function* streamBody(url: string): AsyncGenerator<Uint8Array> {
  const response = await fetch(url, { signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS) });
  if (!response.ok || !response.body) throw new Error(`WCA export download failed: HTTP ${response.status}`);
  const reader = response.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return;
    if (value) yield value;
  }
}

const defaultDeps: ExportJobDeps = {
  fetchInfo: async () => {
    const response = await fetch(EXPORT_INFO_URL, { signal: AbortSignal.timeout(30_000) });
    if (!response.ok) throw new Error(`WCA export info failed: HTTP ${response.status}`);
    return (await response.json()) as ExportInfo;
  },
  download: streamBody,
  readMeta: () => readWcaExportSnapshot<ExportMeta>(exportKeys.meta),
  save: replaceWcaExportSnapshots,
  now: Date.now,
};

/** Returns what happened so the caller (and tests) can tell a skip from an import. */
export async function runWcaExportSync(deps: ExportJobDeps = defaultDeps): Promise<"skipped" | "imported"> {
  const [info, meta] = await Promise.all([deps.fetchInfo(), deps.readMeta()]);
  const exportDate = info.export_date;
  if (!exportDate || !info.tsv_url) throw new Error("WCA export info has no export_date or tsv_url");
  const now = deps.now();
  if (meta?.scrambles && meta.countryRanks && meta.continentRanks && (meta.exportDate === exportDate || now - meta.ingestedAt < MIN_GAP_MS)) return "skipped";
  const snapshots = await ingestExportZip(deps.download(info.tsv_url), exportDate, info.export_version ?? "", now);
  await deps.save(snapshots, exportDate, now);
  return "imported";
}

/**
 * Smallest V8 heap the import runs with. The import keeps the ranking snapshots in memory while it reads the
 * export, and on a 512 MB heap it ran the server out of memory about 20 seconds in, killing the whole site
 * in a restart loop. Override with WCA_EXPORT_MIN_HEAP_MB.
 */
export const WCA_EXPORT_MIN_HEAP_MB = 1024;

export function wcaExportHeapIsEnough(env: NodeJS.ProcessEnv = process.env, heapLimitBytes = getHeapStatistics().heap_size_limit) {
  const configured = Number(env.WCA_EXPORT_MIN_HEAP_MB);
  const minMb = Number.isFinite(configured) && configured > 0 ? configured : WCA_EXPORT_MIN_HEAP_MB;
  return heapLimitBytes >= minMb * 1024 * 1024;
}

/** Rankings change slowly, so one check every 12 hours is enough; an import runs at most once every two days. */
export function startWcaExportScheduler(): () => void {
  if (process.env.WCA_EXPORT_DISABLED === "1" || !process.env.DATABASE_URL) return () => undefined;
  if (!wcaExportHeapIsEnough()) {
    const limitMb = Math.round(getHeapStatistics().heap_size_limit / 1024 / 1024);
    console.warn(`[WcaExport] Import off: the heap limit is ${limitMb} MB, below the ${WCA_EXPORT_MIN_HEAP_MB} MB the import needs.`);
    return () => undefined;
  }
  let running = false;
  const tick = () => {
    if (running) return;
    running = true;
    runWcaExportSync()
      .then(result => {
        if (result === "imported") console.log("[WcaExport] Imported a new results export.");
      })
      .catch(error => console.warn("[WcaExport] Sync failed:", error))
      .finally(() => {
        running = false;
      });
  };
  const timer = setInterval(tick, CHECK_INTERVAL_MS);
  timer.unref?.();
  const first = setTimeout(tick, 60_000);
  first.unref?.();
  return () => {
    clearInterval(timer);
    clearTimeout(first);
  };
}
