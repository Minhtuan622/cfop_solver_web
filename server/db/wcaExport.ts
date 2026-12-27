import { eq, sql } from "drizzle-orm";
import { cfopWcaExport } from "../../drizzle/schema";
import { requireDb } from "./core";
import { unpackText } from "./packed";

/** Payload nén có tiền tố này; dòng nhập trước đó là JSON thường. */
export const PACKED_PREFIX = "gz:";

/** Ghi một lô snapshot đã nén sẵn (job nhập chạy ngoài web gửi lên). */
export async function upsertWcaExportRows(rows: ReadonlyArray<{ key: string; payload: string }>, exportDate: string, now: number) {
  if (rows.length === 0) return;
  const db = await requireDb();
  await db
    .insert(cfopWcaExport)
    .values(rows.map(row => ({ key: row.key, exportDate, payload: row.payload, updatedAt: now })))
    .onDuplicateKeyUpdate({ set: { exportDate: sql`values(${cfopWcaExport.exportDate})`, payload: sql`values(${cfopWcaExport.payload})`, updatedAt: now } });
}

/** Trả chỗ trống của bảng về cho ổ đĩa; chỉ cần sau lần đầu đổi sang dạng nén. */
export async function compactWcaExportTable() {
  const db = await requireDb();
  await db.execute(sql`OPTIMIZE TABLE ${cfopWcaExport}`);
}

export async function readWcaExportSnapshot<T>(key: string): Promise<T | null> {
  const db = await requireDb();
  const [row] = await db.select({ payload: cfopWcaExport.payload }).from(cfopWcaExport).where(eq(cfopWcaExport.key, key)).limit(1);
  if (!row) return null;
  try {
    const text = row.payload.startsWith(PACKED_PREFIX) ? await unpackText(row.payload.slice(PACKED_PREFIX.length)) : row.payload;
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}
