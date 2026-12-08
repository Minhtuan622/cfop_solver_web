import { eq } from "drizzle-orm";
import { cfopWcaExport } from "../../drizzle/schema";
import { requireDb } from "./core";

/** Replaces every snapshot of a finished import in one transaction, so readers never see half of an old and half of a new export. */
export async function replaceWcaExportSnapshots(snapshots: ReadonlyMap<string, unknown>, exportDate: string, now: number) {
  const db = await requireDb();
  await db.transaction(async tx => {
    for (const [key, value] of snapshots) {
      const payload = JSON.stringify(value);
      await tx
        .insert(cfopWcaExport)
        .values({ key, exportDate, payload, updatedAt: now })
        .onDuplicateKeyUpdate({ set: { exportDate, payload, updatedAt: now } });
    }
  });
}

export async function readWcaExportSnapshot<T>(key: string): Promise<T | null> {
  const db = await requireDb();
  const [row] = await db.select({ payload: cfopWcaExport.payload }).from(cfopWcaExport).where(eq(cfopWcaExport.key, key)).limit(1);
  if (!row) return null;
  try {
    return JSON.parse(row.payload) as T;
  } catch {
    return null;
  }
}
