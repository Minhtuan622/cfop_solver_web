import { and, gte, inArray, ne, sql } from "drizzle-orm";
import { cfopAccountSessions, cfopAccounts } from "../../drizzle/schema";
import { requireDb } from "../db/core";
import { LAST_SEEN_REFRESH_MS } from "../db/account";
import { hasChatListener } from "./chatEventBus";

/**
 * A session's lastSeenAt is only written every LAST_SEEN_REFRESH_MS, so "recently active" has to cover one
 * refresh gap plus a minute; anyone with a chat stream open on this server counts at once.
 */
export const ONLINE_WINDOW_MS = LAST_SEEN_REFRESH_MS + 60_000;

/**
 * Which of these accounts look online. Accounts that hide their activity ("nobody") never show as online.
 * One query by the sessions' accountId index, for the few people on a chat screen.
 */
export async function onlineAccountIds(ids: readonly number[], now = Date.now()): Promise<Set<number>> {
  const unique = [...new Set(ids)];
  if (!unique.length) return new Set();
  const db = await requireDb();
  const since = new Date(now - ONLINE_WINDOW_MS);
  const rows = await db
    .select({ id: cfopAccounts.id, recent: sql<number>`max(${cfopAccountSessions.lastSeenAt} >= ${since})` })
    .from(cfopAccounts)
    .leftJoin(cfopAccountSessions, and(inArray(cfopAccountSessions.accountId, unique), sql`${cfopAccountSessions.accountId} = ${cfopAccounts.id}`, gte(cfopAccountSessions.expiresAt, new Date(now))))
    .where(and(inArray(cfopAccounts.id, unique), ne(cfopAccounts.activityVisibility, "nobody")))
    .groupBy(cfopAccounts.id);
  return new Set(rows.filter(row => Number(row.recent) === 1 || hasChatListener(row.id)).map(row => row.id));
}
