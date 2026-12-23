import { and, eq, isNull, lt, or } from "drizzle-orm";
import { cfopBackupState } from "../../drizzle/schema";
import { requireDb } from "./core";

/** Bảng chỉ có một dòng. */
const ROW = 1;

export async function readBackupState() {
  const db = await requireDb();
  const [row] = await db.select().from(cfopBackupState).where(eq(cfopBackupState.id, ROW));
  return row ?? null;
}

/** Giữ lượt chạy, để hai bản máy chủ chạy song song lúc deploy không gửi trùng. */
export async function claimBackupRun(now: number, minGap: number) {
  const db = await requireDb();
  await db.insert(cfopBackupState).values({ id: ROW }).onDuplicateKeyUpdate({ set: { id: ROW } });
  const [result] = await db
    .update(cfopBackupState)
    .set({ lastAttemptAt: now })
    .where(and(eq(cfopBackupState.id, ROW), or(isNull(cfopBackupState.lastAttemptAt), lt(cfopBackupState.lastAttemptAt, now - minGap))));
  return result.affectedRows > 0;
}

export async function recordBackupResult(result: { lastSuccessAt?: number; lastSizeBytes?: number; lastError: string | null }) {
  const db = await requireDb();
  await db.update(cfopBackupState).set(result).where(eq(cfopBackupState.id, ROW));
}

/** Khóa mới thì bản gần nhất không còn tính, để gửi ngay một bản mở được bằng khóa này. */
export async function saveBackupPublicKey(publicKey: string, now: number) {
  const db = await requireDb();
  const set = { publicKey, keyCreatedAt: now, lastAttemptAt: null, lastSuccessAt: null, lastSizeBytes: null, lastError: null };
  await db.insert(cfopBackupState).values({ id: ROW, ...set }).onDuplicateKeyUpdate({ set });
}
