import { totalmem } from "node:os";
import { Worker } from "node:worker_threads";
import { readWcaExportSnapshot, replaceWcaExportSnapshots } from "../../db/wcaExport";
import { exportKeys, type ExportMeta } from "../../../shared/wcaExport";
import { AWARDS_VERSION } from "./awards";
import { ingestExportZip } from "./ingest";

const EXPORT_INFO_URL = "https://www.worldcubeassociation.org/api/v0/export/public";
const CHECK_INTERVAL_MS = 12 * 60 * 60 * 1000;
const MIN_GAP_MS = 2 * 24 * 60 * 60 * 1000;
const DOWNLOAD_TIMEOUT_MS = 30 * 60 * 1000;
/** An import that never finished (the machine killed it, a deploy) is not tried again before this, so it cannot loop. */
const RETRY_GAP_MS = 11 * 60 * 60 * 1000;

type ExportInfo = { export_date?: string; export_version?: string; tsv_url?: string };

export type ExportJobDeps = {
  fetchInfo: () => Promise<ExportInfo>;
  download: (url: string) => AsyncIterable<Uint8Array>;
  readMeta: () => Promise<ExportMeta | null>;
  save: (snapshots: ReadonlyMap<string, unknown>, exportDate: string, now: number) => Promise<void>;
  now: () => number;
  readAttempt: () => Promise<{ startedAt: number; awards?: number } | null>;
  recordAttempt: (exportDate: string, now: number) => Promise<void>;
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
  readAttempt: () => readWcaExportSnapshot<{ startedAt: number; awards?: number }>(exportKeys.attempt),
  recordAttempt: (exportDate, now) => replaceWcaExportSnapshots(new Map([[exportKeys.attempt, { startedAt: now, awards: AWARDS_VERSION }]]), exportDate, now),
};

/** Returns what happened so the caller (and tests) can tell a skip from an import. */
export async function runWcaExportSync(deps: ExportJobDeps = defaultDeps): Promise<"skipped" | "imported"> {
  const [info, meta] = await Promise.all([deps.fetchInfo(), deps.readMeta()]);
  const exportDate = info.export_date;
  if (!exportDate || !info.tsv_url) throw new Error("WCA export info has no export_date or tsv_url");
  const now = deps.now();
  if (meta?.scrambles && meta.countryRanks && meta.continentRanks && meta.awards === AWARDS_VERSION && (meta.exportDate === exportDate || now - meta.ingestedAt < MIN_GAP_MS)) return "skipped";
  const attempt = await deps.readAttempt();
  // Data stored by an older version of the yearly awards is re-imported at once; only an attempt made by this version is waited out.
  const shapeChanged = meta !== null && meta.awards !== AWARDS_VERSION;
  if (attempt && (!shapeChanged || attempt.awards === AWARDS_VERSION) && now - attempt.startedAt < RETRY_GAP_MS) return "skipped";
  await deps.recordAttempt(exportDate, now);
  const snapshots = await ingestExportZip(deps.download(info.tsv_url), exportDate, info.export_version ?? "", now);
  await deps.save(snapshots, exportDate, now);
  return "imported";
}

/**
 * The import runs in its own thread with its own heap limit, so running out of memory ends that thread and not
 * the web server. It needs about 350 MB of heap; inside the server's ~490 MB heap it restarted the whole site.
 * Override with WCA_EXPORT_HEAP_MB.
 */
export const WCA_EXPORT_HEAP_MB = 512;
/** Smallest memory of the machine or container the import runs on. Override with WCA_EXPORT_MIN_MEMORY_MB. */
export const WCA_EXPORT_MIN_MEMORY_MB = 900;

const positiveMb = (value: string | undefined, fallback: number) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

/** The container's limit when there is one, otherwise the machine's memory. */
const memoryLimit = () => {
  const constrained = process.constrainedMemory?.() ?? 0;
  return constrained > 0 ? Math.min(constrained, totalmem()) : totalmem();
};

export function wcaExportMemoryIsEnough(env: NodeJS.ProcessEnv = process.env, limitBytes = memoryLimit()) {
  return limitBytes >= positiveMb(env.WCA_EXPORT_MIN_MEMORY_MB, WCA_EXPORT_MIN_MEMORY_MB) * 1024 * 1024;
}

function runInWorker(): Promise<"skipped" | "imported"> {
  // Built, this file is bundled into dist/ and the worker is its own entry beside it; in dev both are TypeScript.
  const entry = import.meta.url.endsWith(".ts") ? "./worker.ts" : "./wcaExportWorker.js";
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL(entry, import.meta.url), {
      resourceLimits: { maxOldGenerationSizeMb: positiveMb(process.env.WCA_EXPORT_HEAP_MB, WCA_EXPORT_HEAP_MB) },
    });
    let result: "skipped" | "imported" | undefined;
    worker.on("message", message => (result = message));
    worker.on("error", reject);
    worker.on("exit", code => (result ? resolve(result) : reject(new Error(`WCA export worker stopped with code ${code}`))));
    worker.unref();
  });
}

/** Rankings change slowly, so one check every 12 hours is enough; an import runs at most once every two days. */
export function startWcaExportScheduler(): () => void {
  if (process.env.WCA_EXPORT_DISABLED === "1" || !process.env.DATABASE_URL) return () => undefined;
  if (!wcaExportMemoryIsEnough()) {
    console.warn(`[WcaExport] Import off: ${Math.round(memoryLimit() / 1024 / 1024)} MB of memory is below the ${WCA_EXPORT_MIN_MEMORY_MB} MB the import needs.`);
    return () => undefined;
  }
  let running = false;
  const tick = () => {
    if (running) return;
    running = true;
    runInWorker()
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
