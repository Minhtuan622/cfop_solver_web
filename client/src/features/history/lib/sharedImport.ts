import { importCstimerSolveHistory, type CstimerImportSummary } from "@/lib/solveHistory";

export const SHARE_CACHE = "cfop-share-target";
export const SHARE_FILE_KEY = "/shared-file";

/** Takes the file the service worker parked for this visit (and removes it so a reload cannot import it twice). */
export async function takeSharedFile(): Promise<string | null> {
  if (typeof caches === "undefined") return null;
  try {
    const cache = await caches.open(SHARE_CACHE);
    const response = await cache.match(SHARE_FILE_KEY);
    if (!response) return null;
    await cache.delete(SHARE_FILE_KEY);
    return await response.text();
  } catch {
    return null;
  }
}

/**
 * Only csTimer exports are merged automatically: they are deduplicated against existing solves.
 * A CFOP backup replaces the whole history, so it stays behind the explicit "Import JSON" action.
 */
export function importSharedText(text: string): CstimerImportSummary {
  return importCstimerSolveHistory(JSON.parse(text));
}
