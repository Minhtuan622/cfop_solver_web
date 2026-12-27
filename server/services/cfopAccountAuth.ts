import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { parseCookie } from "cookie";
import { TRPCError } from "@trpc/server";
import { AccountSessionUnavailableError } from "../db/accountSessionError";
import type { Request, Response } from "express";
import type { CfopAccount } from "../../drizzle/schema";
import { createCfopAccountSession, findCfopAccountBySessionHash, revokeCfopAccountSession } from "../db";
import { isSecureRequest } from "../_core/cookies";
import { proxyTrustEnabled } from "../_core/proxy";
import { clientAddress } from "../infrastructure/rateLimit";
import { maskIpAddress, parseDeviceInfo } from "../../shared/deviceInfo";
import { accountLockedError, assertAccountNotLocked, isCommunityAdminEmail } from "./communityAdmin";

const HASH_PREFIX = "scrypt";
const HASH_PARAMS = { N: 16_384, r: 8, p: 1, keyLength: 64 };
const SESSION_DAYS = 30;
const CFOP_ACCOUNT_COOKIE = "cfop_account_session";

export type PublicCfopAccount = Pick<CfopAccount, "id" | "email" | "displayName" | "bio" | "avatarUrl" | "goalMs" | "wcaId" | "createdAt" | "lastSignedIn"> & {
  /** Quản trị cộng đồng (email nằm trong CFOP_ADMIN_EMAILS): thấy trang xử lý báo cáo. */
  isAdmin?: boolean;
};

function derivePasswordKey(password: string, salt: string, N: number, r: number, p: number) {
  return new Promise<Buffer>((resolve, reject) => {
    scryptCallback(password, salt, HASH_PARAMS.keyLength, { N, r, p, maxmem: 64 * 1024 * 1024 }, (error, key) => {
      if (error) reject(error); else resolve(key as Buffer);
    });
  });
}

export function toPublicCfopAccount(account: CfopAccount): PublicCfopAccount {
  return { id: account.id, email: account.email, displayName: account.displayName, bio: account.bio, avatarUrl: account.customAvatarAt ? `/api/avatar/${account.id}?v=${account.customAvatarAt}` : account.avatarUrl, goalMs: account.goalMs, wcaId: account.wcaId, createdAt: account.createdAt, lastSignedIn: account.lastSignedIn, isAdmin: isCommunityAdminEmail(account.email) };
}

export function normalizeEmail(email: string) {
  return email.trim().toLocaleLowerCase("en-US");
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("base64url");
  const derived = await derivePasswordKey(password, salt, HASH_PARAMS.N, HASH_PARAMS.r, HASH_PARAMS.p);
  return [HASH_PREFIX, HASH_PARAMS.N, HASH_PARAMS.r, HASH_PARAMS.p, salt, derived.toString("base64url")].join("$");
}

export async function verifyPassword(password: string, encoded: string) {
  const [prefix, n, r, p, salt, expected] = encoded.split("$");
  if (prefix !== HASH_PREFIX || !salt || !expected) return false;
  const N = Number(n), R = Number(r), P = Number(p);
  if (![N, R, P].every(Number.isSafeInteger)) return false;
  const actual = await derivePasswordKey(password, salt, N, R, P);
  const expectedBuffer = Buffer.from(expected, "base64url");
  return expectedBuffer.length === actual.length && timingSafeEqual(expectedBuffer, actual);
}

export function hashSessionToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function cfopAccountCookieOptions(req: Request) {
  const secure = isSecureRequest(req);
  return { httpOnly: true, path: "/", sameSite: secure ? ("none" as const) : ("lax" as const), secure, maxAge: SESSION_DAYS * 24 * 60 * 60 * 1000 };
}

/** App native (Capacitor) không giữ cookie chéo origin ổn định nên gửi token qua header Authorization. */
export const NATIVE_CLIENT_HEADER = "x-cfop-client";
export const NATIVE_SESSION_HEADER = "x-cfop-session-token";

function readSessionToken(req: Request): string | undefined {
  const authorization = req.headers.authorization;
  if (authorization?.toLowerCase().startsWith("bearer ")) {
    const token = authorization.slice(7).trim();
    if (token) return token;
  }
  return parseCookie(req.headers.cookie ?? "")[CFOP_ACCOUNT_COOKIE];
}

export async function createCfopAccountBrowserSession(req: Request, res: Response, accountId: number): Promise<string> {
  await assertAccountNotLocked(accountId);
  const rawToken = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  const device = parseDeviceInfo(req.headers["user-agent"], req.headers[NATIVE_CLIENT_HEADER] === "native");
  try {
    await createCfopAccountSession(accountId, hashSessionToken(rawToken), expiresAt, { ...device, ipMasked: maskIpAddress(clientAddress(req, proxyTrustEnabled())) });
  } catch (error) {
    // Account state can change after the friendly precheck. Translate only
    // the typed write-side rejection; do not expose an internal DB error.
    if (error instanceof AccountSessionUnavailableError) {
      if (error.code === "ACCOUNT_LOCKED") throw accountLockedError();
      throw new TRPCError({ code: "UNAUTHORIZED", message: "CFOP_ACCOUNT_REQUIRED" });
    }
    throw error;
  }
  res.cookie(CFOP_ACCOUNT_COOKIE, rawToken, cfopAccountCookieOptions(req));
  if (req.headers[NATIVE_CLIENT_HEADER] === "native") res.setHeader(NATIVE_SESSION_HEADER, rawToken);
  return rawToken;
}

export async function getCfopAccountFromRequest(req: Request) {
  const rawToken = readSessionToken(req);
  if (!rawToken) return null;
  return findCfopAccountBySessionHash(hashSessionToken(rawToken));
}

export async function clearCfopAccountBrowserSession(req: Request, res: Response) {
  const rawToken = readSessionToken(req);
  if (rawToken) await revokeCfopAccountSession(hashSessionToken(rawToken));
  res.clearCookie(CFOP_ACCOUNT_COOKIE, { ...cfopAccountCookieOptions(req), maxAge: 0 });
}

export function currentSessionTokenHash(req: Request): string | null {
  const rawToken = readSessionToken(req);
  return rawToken ? hashSessionToken(rawToken) : null;
}
