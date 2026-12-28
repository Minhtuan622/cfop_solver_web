import { and, desc, eq, gt, inArray, isNull, lt, ne, sql } from "drizzle-orm";
import { packJson, unpackJson } from "./packed";
import { CfopAccount, cfopAccountAvatars, cfopAccountBackgrounds, cfopAccountCloudStates, cfopAccountIdentities, cfopAccountSessions, cfopAccounts, cfopAlertSubscriptions, cfopGroupEventRsvps, cfopGroupEvents, cfopPasswordResetTokens, cfopPushSubscriptions, cfopWcaOauthStates } from "../../drizzle/schema";
import { requireDb, getDb } from "./core";
import { AccountSessionUnavailableError } from "./accountSessionError";
import { countersTouchedBy, recountTouched } from "./counters";
import { cfopAccountPublicSelect, cfopAccountWcaSelect } from "./accountSelectors";
import { clearWcaCompetitionLinks } from "./suggestions";
import { SessionCache } from "../infrastructure/sessionCache";

/** Phiên → tài khoản, giữ ngắn trong tiến trình để mỗi request không phải hỏi MySQL. */
export const sessionAccountCache = new SessionCache<CfopAccount>({
  ttlMs: Math.max(0, Number(process.env.SESSION_CACHE_TTL_MS ?? 30_000)),
  maxEntries: 50_000,
});

/** `lastSeenAt` chỉ cần chính xác tới vài phút; ghi mỗi request sẽ làm MySQL quá tải. */
export const LAST_SEEN_REFRESH_MS = 5 * 60 * 1000;

export async function findCfopAccountByEmail(email: string) {
  const db = await requireDb();
  return (await db.select().from(cfopAccounts).where(eq(cfopAccounts.email, email)).limit(1))[0];
}

export async function findCfopAccountByWcaId(wcaId: string) {
  const db = await requireDb();
  return (await db.select().from(cfopAccounts).where(eq(cfopAccounts.wcaId, wcaId)).limit(1))[0];
}

export async function findCfopAccountById(id: number) {
  const db = await requireDb();
  return (await db.select().from(cfopAccounts).where(eq(cfopAccounts.id, id)).limit(1))[0];
}

export async function findCfopAccountPublicById(id: number) {
  const db = await requireDb();
  return (await db.select(cfopAccountPublicSelect).from(cfopAccounts).where(eq(cfopAccounts.id, id)).limit(1))[0] ?? null;
}

export async function findCfopAccountWcaById(id: number) {
  const db = await requireDb();
  return (await db.select(cfopAccountWcaSelect).from(cfopAccounts).where(eq(cfopAccounts.id, id)).limit(1))[0] ?? null;
}

export async function createCfopAccount(values: { email: string; displayName: string; passwordHash: string }) {
  const db = await requireDb();
  await db.insert(cfopAccounts).values(values);
  const account = await findCfopAccountByEmail(values.email);
  if (!account) throw new Error("Account creation did not return a row");
  return account;
}

export type OAuthProvider = "google" | "facebook";

export async function findCfopIdentity(provider: OAuthProvider, subject: string) {
  const db = await requireDb();
  return (await db.select().from(cfopAccountIdentities)
    .where(and(eq(cfopAccountIdentities.provider, provider), eq(cfopAccountIdentities.providerSubject, subject)))
    .limit(1))[0] ?? null;
}

export async function listCfopIdentities(accountId: number) {
  const db = await requireDb();
  return db.select({
    provider: cfopAccountIdentities.provider,
    email: cfopAccountIdentities.email,
    createdAt: cfopAccountIdentities.createdAt,
  }).from(cfopAccountIdentities).where(eq(cfopAccountIdentities.accountId, accountId));
}

export async function linkCfopIdentity(accountId: number, provider: OAuthProvider, subject: string, email: string) {
  const db = await requireDb();
  await db.insert(cfopAccountIdentities).values({ accountId, provider, providerSubject: subject, email });
}

export async function unlinkCfopIdentity(accountId: number, provider: OAuthProvider) {
  const db = await requireDb();
  await db.delete(cfopAccountIdentities).where(and(
    eq(cfopAccountIdentities.accountId, accountId),
    eq(cfopAccountIdentities.provider, provider),
  ));
}

export async function markCfopAccountSignedIn(accountId: number) {
  const db = await requireDb();
  await db.update(cfopAccounts).set({ lastSignedIn: new Date() }).where(eq(cfopAccounts.id, accountId));
  sessionAccountCache.invalidateAccount(accountId);
}

export async function updateCfopAccountProfile(accountId: number, patch: { displayName: string; bio: string; goalMs: number | null }) {
  const db = await requireDb();
  await db.update(cfopAccounts).set({ ...patch, updatedAt: new Date() }).where(eq(cfopAccounts.id, accountId));
  sessionAccountCache.invalidateAccount(accountId);
  const account = await findCfopAccountById(accountId);
  if (!account) throw new Error("Account not found after profile update");
  return account;
}

export async function updateCfopAccountWcaId(accountId: number, wcaId: string | null) {
  const db = await requireDb();
  // Chỉ gọi với wcaId đã được WCA xác nhận (đăng nhập hoặc liên kết), hoặc null khi gỡ.
  await db.update(cfopAccounts).set({ wcaId, wcaVerifiedAt: wcaId ? new Date() : null, updatedAt: new Date() }).where(eq(cfopAccounts.id, accountId));
  sessionAccountCache.invalidateAccount(accountId);
  const account = await findCfopAccountById(accountId);
  if (!account) throw new Error("Account not found after WCA update");
  return account;
}

/** WCA ID đã được chứng minh thuộc về accountId: tài khoản khác đang giữ nó mà chưa được WCA xác nhận thì nhả ra. */
export async function releaseUnverifiedWcaId(wcaId: string, accountId: number) {
  const db = await requireDb();
  const holder = await findCfopAccountByWcaId(wcaId);
  if (!holder || holder.id === accountId || holder.wcaVerifiedAt) return;
  await db.update(cfopAccounts).set({ wcaId: null, avatarUrl: "", updatedAt: new Date() }).where(and(eq(cfopAccounts.id, holder.id), isNull(cfopAccounts.wcaVerifiedAt)));
  sessionAccountCache.invalidateAccount(holder.id);
  await clearWcaCompetitionLinks(holder.id);
}

export async function updateCfopAccountAvatar(accountId: number, avatarUrl: string | null) {
  const db = await requireDb();
  await db.update(cfopAccounts).set({ avatarUrl: avatarUrl ?? "", updatedAt: new Date() }).where(eq(cfopAccounts.id, accountId));
  sessionAccountCache.invalidateAccount(accountId);
  const account = await findCfopAccountById(accountId);
  if (!account) throw new Error("Account not found after avatar update");
  return account;
}

export async function updateCfopAccountPassword(accountId: number, passwordHash: string, keepTokenHash?: string | null) {
  const db = await requireDb();
  await db.update(cfopAccounts).set({ passwordHash, updatedAt: new Date() }).where(eq(cfopAccounts.id, accountId));
  if (keepTokenHash) {
    await revokeOtherCfopAccountSessions(accountId, keepTokenHash);
  } else {
    await db.delete(cfopAccountSessions).where(eq(cfopAccountSessions.accountId, accountId));
  }
  sessionAccountCache.invalidateAccount(accountId);
}

export const MAX_SESSIONS_PER_ACCOUNT = 10;

export type CfopAccountSessionMeta = Pick<typeof cfopAccountSessions.$inferInsert, "deviceType" | "clientKind" | "os" | "browser" | "ipMasked">;

export async function createCfopAccountSession(accountId: number, tokenHash: string, expiresAt: Date, meta?: CfopAccountSessionMeta) {
  const db = await requireDb();
  await db.transaction(async tx => {
    // Same account -> session lock order as administrative lock/revocation.
    // A precheck before opening the session is not sufficient: lock/delete
    // may have committed while the login request was in flight.
    const [account] = await tx.select({ lockedAt: cfopAccounts.lockedAt }).from(cfopAccounts)
      .where(eq(cfopAccounts.id, accountId)).for("update");
    if (!account) throw new AccountSessionUnavailableError("ACCOUNT_MISSING");
    if (account.lockedAt) throw new AccountSessionUnavailableError("ACCOUNT_LOCKED");
    const now = new Date();
    await tx.delete(cfopAccountSessions).where(and(eq(cfopAccountSessions.accountId, accountId), lt(cfopAccountSessions.expiresAt, now)));
    const sessions = await tx.select().from(cfopAccountSessions).where(eq(cfopAccountSessions.accountId, accountId))
      .orderBy(cfopAccountSessions.createdAt, cfopAccountSessions.id);
    while (sessions.length >= MAX_SESSIONS_PER_ACCOUNT) {
      await tx.delete(cfopAccountSessions).where(eq(cfopAccountSessions.id, sessions[0]!.id));
      sessions.shift();
    }
    await tx.insert(cfopAccountSessions).values({ accountId, tokenHash, expiresAt, lastSeenAt: now, ...meta });
  }, { isolationLevel: "read committed" });
  sessionAccountCache.invalidateAccount(accountId);
}

export async function revokeOtherCfopAccountSessions(accountId: number, keepTokenHash: string) {
  const db = await requireDb();
  await db.delete(cfopAccountSessions).where(and(eq(cfopAccountSessions.accountId, accountId), ne(cfopAccountSessions.tokenHash, keepTokenHash)));
  sessionAccountCache.invalidateAccount(accountId);
}

export async function listCfopAccountSessions(accountId: number) {
  const db = await requireDb();
  return db
    .select({
      id: cfopAccountSessions.id,
      tokenHash: cfopAccountSessions.tokenHash,
      deviceType: cfopAccountSessions.deviceType,
      clientKind: cfopAccountSessions.clientKind,
      os: cfopAccountSessions.os,
      browser: cfopAccountSessions.browser,
      ipMasked: cfopAccountSessions.ipMasked,
      createdAt: cfopAccountSessions.createdAt,
      lastSeenAt: cfopAccountSessions.lastSeenAt,
    })
    .from(cfopAccountSessions)
    .where(and(eq(cfopAccountSessions.accountId, accountId), gt(cfopAccountSessions.expiresAt, new Date())))
    .orderBy(desc(cfopAccountSessions.lastSeenAt));
}

export async function revokeCfopAccountSessionById(accountId: number, sessionId: number) {
  const db = await requireDb();
  await db.delete(cfopAccountSessions).where(and(eq(cfopAccountSessions.accountId, accountId), eq(cfopAccountSessions.id, sessionId)));
  sessionAccountCache.invalidateAccount(accountId);
}

export async function cleanExpiredAuthData() {
  const now = new Date();
  const db = await requireDb();
  await db.delete(cfopAccountSessions).where(lt(cfopAccountSessions.expiresAt, now));
  await db.delete(cfopPasswordResetTokens).where(lt(cfopPasswordResetTokens.expiresAt, now));
  await db.delete(cfopWcaOauthStates).where(lt(cfopWcaOauthStates.expiresAt, now));
}

export async function findCfopAccountBySessionHash(tokenHash: string): Promise<CfopAccount | null> {
  const cached = sessionAccountCache.get(tokenHash);
  if (cached) return cached;
  const db = await getDb();
  if (!db) return null;
  const generation = sessionAccountCache.generation();
  const now = new Date();
  // Một truy vấn JOIN thay cho hai truy vấn nối tiếp (phiên rồi tài khoản).
  const row = (await db
    .select({ account: cfopAccounts, sessionId: cfopAccountSessions.id, expiresAt: cfopAccountSessions.expiresAt, lastSeenAt: cfopAccountSessions.lastSeenAt })
    .from(cfopAccountSessions)
    .innerJoin(cfopAccounts, eq(cfopAccounts.id, cfopAccountSessions.accountId))
    .where(and(eq(cfopAccountSessions.tokenHash, tokenHash), gt(cfopAccountSessions.expiresAt, now), isNull(cfopAccounts.lockedAt)))
    .limit(1))[0];
  if (!row) return null;
  if (now.getTime() - row.lastSeenAt.getTime() >= LAST_SEEN_REFRESH_MS) {
    await db.update(cfopAccountSessions).set({ lastSeenAt: now }).where(eq(cfopAccountSessions.id, row.sessionId));
  }
  sessionAccountCache.set(tokenHash, row.account.id, row.account, row.expiresAt.getTime(), generation);
  return row.account;
}

export async function revokeCfopAccountSession(tokenHash: string) {
  const db = await getDb();
  if (!db) return;
  await db.delete(cfopAccountSessions).where(eq(cfopAccountSessions.tokenHash, tokenHash));
  sessionAccountCache.invalidateToken(tokenHash);
}

export async function getCfopAccountCloudState(accountId: number) {
  const db = await requireDb();
  const row = (await db.select().from(cfopAccountCloudStates).where(eq(cfopAccountCloudStates.accountId, accountId)).limit(1))[0];
  return row ? { ...row, payload: await unpackJson(row.payload) } : null;
}

function cloudStateConflict() {
  const error = new Error("Cloud state revision conflict") as Error & {
    code?: string;
    status?: number;
  };
  error.code = "CONFLICT";
  error.status = 409;
  return error;
}

export async function saveCfopAccountCloudState(accountId: number, payload: unknown, expectedRevision?: number | null) {
  const db = await requireDb();
  const current = await getCfopAccountCloudState(accountId);
  const storedRevision = current?.version ?? 0;
  const expected = expectedRevision ?? 0;
  if (expected !== storedRevision) throw cloudStateConflict();
  const updatedAt = new Date();
  const stored = await packJson(payload);
  if (current) {
    const [header] = await db
      .update(cfopAccountCloudStates)
      .set({ payload: stored, version: storedRevision + 1, updatedAt })
      .where(and(eq(cfopAccountCloudStates.accountId, accountId), eq(cfopAccountCloudStates.version, storedRevision)));
    if (!header.affectedRows) throw cloudStateConflict();
  } else {
    try {
      await db.insert(cfopAccountCloudStates).values({ accountId, payload: stored, version: 1, updatedAt });
    } catch (error) {
      if ((error as { code?: string }).code === "ER_DUP_ENTRY") throw cloudStateConflict();
      throw error;
    }
  }
  return getCfopAccountCloudState(accountId);
}

/** Chỉ đọc mốc thời gian, để client không phải tải lại cả ảnh khi ảnh chưa đổi. */
export async function getCfopAccountBackgroundUpdatedAt(accountId: number): Promise<number | null> {
  const db = await requireDb();
  const row = (
    await db
      .select({ updatedAt: cfopAccountBackgrounds.updatedAt })
      .from(cfopAccountBackgrounds)
      .where(eq(cfopAccountBackgrounds.accountId, accountId))
      .limit(1)
  )[0];
  return row?.updatedAt ?? null;
}

export async function getCfopAccountBackground(accountId: number) {
  const db = await requireDb();
  return (await db.select().from(cfopAccountBackgrounds).where(eq(cfopAccountBackgrounds.accountId, accountId)).limit(1))[0] ?? null;
}

export async function saveCfopAccountBackground(accountId: number, image: string): Promise<number> {
  const db = await requireDb();
  const previous = await getCfopAccountBackgroundUpdatedAt(accountId);
  // Luôn tăng mốc thời gian, kể cả khi đồng hồ máy chủ lùi, để client nhận ra ảnh đã đổi.
  const updatedAt = Math.max(Date.now(), (previous ?? 0) + 1);
  await db
    .insert(cfopAccountBackgrounds)
    .values({ accountId, image, updatedAt })
    .onDuplicateKeyUpdate({ set: { image, updatedAt } });
  return updatedAt;
}

export async function deleteCfopAccountBackground(accountId: number) {
  const db = await requireDb();
  await db.delete(cfopAccountBackgrounds).where(eq(cfopAccountBackgrounds.accountId, accountId));
}

export async function getCfopAccountAvatar(accountId: number) {
  const db = await requireDb();
  return (await db.select().from(cfopAccountAvatars).where(eq(cfopAccountAvatars.accountId, accountId)).limit(1))[0] ?? null;
}

/** Lưu ảnh và đặt mốc trên tài khoản; trả về tài khoản đã cập nhật để client đổi avatar ngay. */
export async function saveCfopAccountAvatar(accountId: number, image: string) {
  const db = await requireDb();
  const previous = (await getCfopAccountAvatar(accountId))?.updatedAt ?? 0;
  const updatedAt = Math.max(Date.now(), previous + 1);
  await db.insert(cfopAccountAvatars).values({ accountId, image, updatedAt }).onDuplicateKeyUpdate({ set: { image, updatedAt } });
  await db.update(cfopAccounts).set({ customAvatarAt: updatedAt }).where(eq(cfopAccounts.id, accountId));
  sessionAccountCache.invalidateAccount(accountId);
  return updatedAt;
}

export async function deleteCfopAccountAvatar(accountId: number) {
  const db = await requireDb();
  await db.delete(cfopAccountAvatars).where(eq(cfopAccountAvatars.accountId, accountId));
  await db.update(cfopAccounts).set({ customAvatarAt: null }).where(eq(cfopAccounts.id, accountId));
  sessionAccountCache.invalidateAccount(accountId);
}

export async function createCfopPasswordResetToken(accountId: number, tokenHash: string, expiresAt: Date) {
  const db = await requireDb();
  await db.delete(cfopPasswordResetTokens).where(eq(cfopPasswordResetTokens.accountId, accountId));
  await db.insert(cfopPasswordResetTokens).values({ accountId, tokenHash, expiresAt });
}

export async function findCfopPasswordResetToken(tokenHash: string) {
  const db = await requireDb();
  return (await db.select().from(cfopPasswordResetTokens).where(and(eq(cfopPasswordResetTokens.tokenHash, tokenHash), gt(cfopPasswordResetTokens.expiresAt, new Date()))).limit(1))[0] ?? null;
}

export async function consumeCfopPasswordResetToken(tokenHash: string, passwordHash: string) {
  const db = await requireDb();
  const reset = await findCfopPasswordResetToken(tokenHash);
  if (!reset) return null;
  // Người đặt lại chứng minh mình giữ email: mọi cách vào khác (liên kết, WCA, thiết bị) do ai gắn trước đó đều bị gỡ.
  await db.update(cfopAccounts).set({ passwordHash, wcaId: null, wcaVerifiedAt: null, avatarUrl: "", updatedAt: new Date() }).where(eq(cfopAccounts.id, reset.accountId));
  await db.delete(cfopAccountIdentities).where(eq(cfopAccountIdentities.accountId, reset.accountId));
  await clearWcaCompetitionLinks(reset.accountId);
  await db.delete(cfopPushSubscriptions).where(eq(cfopPushSubscriptions.accountId, reset.accountId));
  await db.update(cfopAlertSubscriptions).set({ accountId: null }).where(eq(cfopAlertSubscriptions.accountId, reset.accountId));
  await db.delete(cfopWcaOauthStates).where(eq(cfopWcaOauthStates.accountId, reset.accountId));
  await db.delete(cfopAccountSessions).where(eq(cfopAccountSessions.accountId, reset.accountId));
  await db.delete(cfopPasswordResetTokens).where(eq(cfopPasswordResetTokens.id, reset.id));
  sessionAccountCache.invalidateAccount(reset.accountId);
  return findCfopAccountById(reset.accountId);
}

/** Xóa tài khoản; mọi bảng con (phiên, identity, cloud state, phòng thi, push…) tự xóa theo `onDelete: cascade`. */
export async function deleteCfopAccount(accountId: number) {
  const db = await requireDb();
  // Cảm xúc, phiếu bầu, bình luận và tư cách thành viên nhóm xóa theo cascade, nên ghi lại chỗ cần đếm lại trước.
  const touched = await countersTouchedBy(accountId);
  for (let attempt = 0; ; attempt += 1) {
    let rolledBackDeadlock: unknown;
    try {
      await db.transaction(async tx => {
        try {
          // Lock the parent before enumerating its RSVP contributions; the FK
          // prevents a new check-in for this account from committing behind deletion.
          const [account] = await tx.select({ id: cfopAccounts.id }).from(cfopAccounts)
            .where(eq(cfopAccounts.id, accountId)).for("update");
          if (!account) return;
          const rsvps = await tx.select({ eventId: cfopGroupEventRsvps.eventId }).from(cfopGroupEventRsvps)
            .where(eq(cfopGroupEventRsvps.accountId, accountId)).for("update");
          // Exactly one RSVP per (event, account). Use the same atomic delta as
          // setGroupEventRsvp, in the deletion transaction, so a failure rolls back
          // both the counter change and FK cascade. Existing events not affected by
          // this account are untouched; events owned by it will disappear anyway.
          const eventIds = rsvps.map(row => row.eventId).sort((a, b) => a - b);
          for (let start = 0; start < eventIds.length; start += 500) {
            await tx.update(cfopGroupEvents).set({ goingCount: sql`greatest(${cfopGroupEvents.goingCount} - 1, 0)` })
              .where(inArray(cfopGroupEvents.id, eventIds.slice(start, start + 500)));
          }
          await tx.delete(cfopAccounts).where(eq(cfopAccounts.id, accountId));
        } catch (error) {
          // mysql2 returns ER_LOCK_DEADLOCK; Drizzle may wrap it in cause.
          // InnoDB rolls back the entire transaction for 1213. Record only
          // errors raised by a statement, never by an uncertain COMMIT.
          const e = error as { code?: string; errno?: number; cause?: { code?: string; errno?: number } } | null;
          if (e?.code === "ER_LOCK_DEADLOCK" || e?.errno === 1213 || e?.cause?.code === "ER_LOCK_DEADLOCK" || e?.cause?.errno === 1213) rolledBackDeadlock = error;
          throw error;
        }
      }, { isolationLevel: "read committed" });
      break;
    } catch (error) {
      // Drizzle rethrows the original callback error only after successful
      // rollback. A different error (including rollback/connection failure)
      // is not retryable. Re-read all locked rows on the fresh transaction.
      if (rolledBackDeadlock === undefined || error !== rolledBackDeadlock || attempt >= 2) throw error;
    }
  }
  sessionAccountCache.invalidateAccount(accountId);
  await recountTouched(touched);
}
