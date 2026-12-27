import { and, desc, eq, gt, inArray, lt, max, sql } from "drizzle-orm";
import { cfopAlertEvents, cfopAlertSubscriptions } from "../../drizzle/schema";
import { requireDb } from "./core";

export type AlertEventInsert = { dedupeKey: string; kind: string; payload: string; silent: boolean; createdAt: number };

/** Chèn bỏ qua trùng khoá (unique dedupeKey), trả về các khoá thật sự mới. */
export async function insertAlertEvents(events: AlertEventInsert[]) {
  if (events.length === 0) return 0;
  const db = await requireDb();
  const keys = events.map(event => event.dedupeKey);
  const existing = new Set(
    (await db.select({ key: cfopAlertEvents.dedupeKey }).from(cfopAlertEvents).where(sql`${cfopAlertEvents.dedupeKey} in ${keys}`)).map(row => row.key)
  );
  const fresh = events.filter(event => !existing.has(event.dedupeKey));
  if (fresh.length > 0) await db.insert(cfopAlertEvents).ignore().values(fresh);
  return fresh.length;
}

export async function countAlertEvents() {
  const db = await requireDb();
  const [row] = await db.select({ total: sql<number>`count(*)` }).from(cfopAlertEvents);
  return Number(row?.total ?? 0);
}

export async function latestAlertEventId() {
  const db = await requireDb();
  const [row] = await db.select({ id: max(cfopAlertEvents.id) }).from(cfopAlertEvents);
  return Number(row?.id ?? 0);
}

export async function listAlertEvents(options: { afterId?: number; limit: number }) {
  const db = await requireDb();
  const rows = await db
    .select()
    .from(cfopAlertEvents)
    .where(and(eq(cfopAlertEvents.silent, false), gt(cfopAlertEvents.id, options.afterId ?? 0)))
    .orderBy(desc(cfopAlertEvents.id))
    .limit(options.limit);
  return rows;
}

export async function pruneAlertEvents(olderThan: number) {
  const db = await requireDb();
  await db.delete(cfopAlertEvents).where(lt(cfopAlertEvents.createdAt, olderThan));
}

export type AlertSubscriptionInput = {
  endpoint: string;
  p256dh: string;
  auth: string;
  tzOffsetMinutes: number;
  locale: "vi" | "en";
  prefs: string;
  /** Tài khoản đang đăng nhập trên thiết bị, null khi chưa đăng nhập. */
  accountId: number | null;
};

export async function upsertAlertSubscription(input: AlertSubscriptionInput) {
  const db = await requireDb();
  const lastEventId = await latestAlertEventId();
  await db
    .insert(cfopAlertSubscriptions)
    .values({ ...input, lastEventId })
    .onDuplicateKeyUpdate({
      set: { p256dh: input.p256dh, auth: input.auth, tzOffsetMinutes: input.tzOffsetMinutes, locale: input.locale, prefs: input.prefs, accountId: input.accountId },
    });
}

export async function findAlertSubscription(endpoint: string) {
  const db = await requireDb();
  return (await db.select().from(cfopAlertSubscriptions).where(eq(cfopAlertSubscriptions.endpoint, endpoint)).limit(1))[0] ?? null;
}

export async function updateAlertSubscription(endpoint: string, patch: { prefs: string; tzOffsetMinutes: number; locale: "vi" | "en"; accountId: number | null }) {
  const db = await requireDb();
  await db.update(cfopAlertSubscriptions).set(patch).where(eq(cfopAlertSubscriptions.endpoint, endpoint));
}

export async function deleteAlertSubscription(endpoint: string) {
  const db = await requireDb();
  await db.delete(cfopAlertSubscriptions).where(eq(cfopAlertSubscriptions.endpoint, endpoint));
}

export async function deleteAlertSubscriptionById(id: number) {
  const db = await requireDb();
  await db.delete(cfopAlertSubscriptions).where(eq(cfopAlertSubscriptions.id, id));
}

/** The device can log out or be rebound while an earlier push is awaiting. */
export async function isCurrentAlertSubscriptionBinding(id: number, accountId: number) {
  const db = await requireDb();
  const [row] = await db.select({ id: cfopAlertSubscriptions.id }).from(cfopAlertSubscriptions)
    .where(and(eq(cfopAlertSubscriptions.id, id), eq(cfopAlertSubscriptions.accountId, accountId))).limit(1);
  return !!row;
}

/** A delayed provider response may describe an older binding. Delete only
 * the exact old account and credentials, not a row rebound in the meantime.
 * Byte equality avoids collation folding case-sensitive push credentials. */
export async function deleteCommunityAlertSubscriptionIfCurrent(snapshot: { id: number; accountId: number; endpoint: string; p256dh: string; auth: string }) {
  const db = await requireDb();
  await db.delete(cfopAlertSubscriptions).where(and(
    eq(cfopAlertSubscriptions.id, snapshot.id),
    eq(cfopAlertSubscriptions.accountId, snapshot.accountId),
    sql`CAST(${cfopAlertSubscriptions.endpoint} AS BINARY) = CAST(${snapshot.endpoint} AS BINARY)`,
    sql`CAST(${cfopAlertSubscriptions.p256dh} AS BINARY) = CAST(${snapshot.p256dh} AS BINARY)`,
    sql`CAST(${cfopAlertSubscriptions.auth} AS BINARY) = CAST(${snapshot.auth} AS BINARY)`,
  ));
}

export async function listAlertSubscriptions() {
  const db = await requireDb();
  return db.select().from(cfopAlertSubscriptions);
}

export async function setAlertCursor(id: number, lastEventId: number) {
  const db = await requireDb();
  await db.update(cfopAlertSubscriptions).set({ lastEventId }).where(eq(cfopAlertSubscriptions.id, id));
}

/** Thiết bị đã bật thông báo đẩy của những tài khoản này (để gửi thông báo cộng đồng). */
export async function listAccountAlertSubscriptions(accountIds: readonly number[]) {
  if (accountIds.length === 0) return [];
  const db = await requireDb();
  return db.select().from(cfopAlertSubscriptions).where(inArray(cfopAlertSubscriptions.accountId, [...accountIds]));
}
