import type { ExportMeta } from "../../../shared/wcaExport";
import { AWARDS_VERSION } from "./awards";
import { ingestExportZip } from "./ingest";

/**
 * Quyết định có cần nhập bản export WCA hay không rồi nhập. Việc này tốn khoảng 350 MB heap nên chạy trên
 * GitHub Actions (scripts/wca-import.mts), không chạy trong tiến trình web.
 */
const MIN_GAP_MS = 2 * 24 * 60 * 60 * 1000;

export type ExportInfo = { export_date?: string; export_version?: string; tsv_url?: string };

export type ExportJobDeps = {
  fetchInfo: () => Promise<ExportInfo>;
  download: (url: string) => AsyncIterable<Uint8Array>;
  readMeta: () => Promise<ExportMeta | null>;
  save: (snapshots: ReadonlyMap<string, unknown>, exportDate: string, now: number) => Promise<void>;
  now: () => number;
};

/** Returns what happened so the caller (and tests) can tell a skip from an import. */
export async function runWcaExportSync(deps: ExportJobDeps): Promise<"skipped" | "imported"> {
  const [info, meta] = await Promise.all([deps.fetchInfo(), deps.readMeta()]);
  const exportDate = info.export_date;
  if (!exportDate || !info.tsv_url) throw new Error("WCA export info has no export_date or tsv_url");
  const now = deps.now();
  // Dữ liệu lưu theo kiểu cũ (thiếu cờ) được nhập lại ngay, không đợi bản export mới.
  if (meta?.packed && meta.scrambles && meta.countryRanks && meta.continentRanks && meta.awards === AWARDS_VERSION && (meta.exportDate === exportDate || now - meta.ingestedAt < MIN_GAP_MS)) return "skipped";
  const snapshots = await ingestExportZip(deps.download(info.tsv_url), exportDate, info.export_version ?? "", now);
  await deps.save(snapshots, exportDate, now);
  return "imported";
}
