import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { parseCookie } from "cookie";
import type { Request, Response } from "express";
import { consumeCfopWcaOauthState, createCfopAccount, updateCfopAccountAvatar, createCfopWcaOauthState, findCfopAccountByEmail, findCfopAccountByWcaId, releaseUnverifiedWcaId, updateCfopAccountWcaId } from "../db";
import { hashPassword, normalizeEmail } from "./cfopAccountAuth";
import { isSecureRequest } from "../_core/cookies";
import { isFeatureEnabled, SIGNUP_CLOSED_MESSAGE } from "./siteFeatures";

const WCA_AUTHORIZE_URL = "https://www.worldcubeassociation.org/oauth/authorize";
const WCA_TOKEN_URL = "https://www.worldcubeassociation.org/oauth/token";
const WCA_ME_URL = "https://www.worldcubeassociation.org/api/v0/me";
const STATE_TTL_MS = 10 * 60 * 1000;
const WCA_LOGIN_COOKIE = "cfop_wca_login_state";
const WCA_LOGIN_COOKIE_PATH = "/api/wca/oauth";

type WcaOauthConfig = { clientId: string; clientSecret: string; redirectUri: string };

export class WcaOAuthError extends Error {
  constructor(message: string, public readonly code: "NOT_CONFIGURED" | "INVALID_STATE" | "LINK_FAILED" | "ACCOUNT_MISMATCH" | "EMAIL_TAKEN" | "NO_WCA_ID" | "UNVERIFIED" | "SIGNUP_CLOSED") {
    super(message);
  }
}

function getConfig(): WcaOauthConfig | null {
  const clientId = process.env.WCA_CLIENT_ID?.trim();
  const clientSecret = process.env.WCA_CLIENT_SECRET?.trim();
  const redirectUri = process.env.WCA_OAUTH_REDIRECT_URI?.trim();
  if (!clientId || !clientSecret || !redirectUri) return null;
  try {
    const callbackUrl = new URL(redirectUri);
    if (callbackUrl.protocol !== "https:") {
      const isLocalhost = callbackUrl.hostname === "localhost" || callbackUrl.hostname === "127.0.0.1";
      const isDev = process.env.NODE_ENV !== "production";
      if (!isLocalhost || !isDev) return null;
    }
  } catch {
    return null;
  }
  return { clientId, clientSecret, redirectUri };
}

function stateHash(state: string) {
  return createHash("sha256").update(state).digest("hex");
}

function normalizeWcaId(value: unknown) {
  const wcaId = typeof value === "string" ? value.trim().toUpperCase() : "";
  if (!/^\d{4}[A-Z]{4}\d{2}$/.test(wcaId)) throw new WcaOAuthError("WCA không trả về WCA ID hợp lệ.", "LINK_FAILED");
  return wcaId;
}

export function wcaOAuthConfigured() {
  return Boolean(getConfig());
}

export async function beginWcaOAuth(accountId: number) {
  const config = getConfig();
  if (!config) throw new WcaOAuthError("WCA OAuth chưa được cấu hình trên máy chủ.", "NOT_CONFIGURED");
  const state = randomBytes(32).toString("base64url");
  await createCfopWcaOauthState(accountId, stateHash(state), new Date(Date.now() + STATE_TTL_MS));
  const url = new URL(WCA_AUTHORIZE_URL);
  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("redirect_uri", config.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "public");
  url.searchParams.set("state", state);
  return url.toString();
}

export async function completeWcaOAuth(input: { code: string; state: string; activeAccountId: number }) {
  const config = getConfig();
  if (!config) throw new WcaOAuthError("WCA OAuth chưa được cấu hình trên máy chủ.", "NOT_CONFIGURED");
  const savedState = await consumeCfopWcaOauthState(stateHash(input.state));
  if (!savedState) throw new WcaOAuthError("Liên kết WCA đã hết hạn hoặc không hợp lệ.", "INVALID_STATE");
  if (savedState.accountId !== input.activeAccountId) throw new WcaOAuthError("Phiên tài khoản Cubivance không khớp với yêu cầu liên kết WCA.", "ACCOUNT_MISMATCH");

  const me = await fetchWcaMe(config, input.code);
  const wcaId = normalizeWcaId(me.wcaId);
  try {
    await releaseUnverifiedWcaId(wcaId, input.activeAccountId);
    await updateCfopAccountWcaId(input.activeAccountId, wcaId);
    const account = await updateCfopAccountAvatar(input.activeAccountId, me.avatarUrl);
    return { wcaId, account };
  } catch {
    throw new WcaOAuthError("Không thể xác minh tài khoản WCA. Hãy thử liên kết lại.", "LINK_FAILED");
  }
}

type WcaMe = { userId: string; wcaId: unknown; email: string; name: string; avatarUrl: string | null };

/** Ảnh WCA là avatar duy nhất của tài khoản; chỉ nhận URL https. */
export function wcaAvatarUrl(avatar: unknown): string | null {
  const a = (avatar ?? {}) as { thumb_url?: unknown; url?: unknown };
  const url = typeof a.thumb_url === "string" && a.thumb_url ? a.thumb_url : typeof a.url === "string" ? a.url : "";
  return /^https:\/\//.test(url) && url.length <= 500 ? url : null;
}

async function fetchWcaMe(config: WcaOauthConfig, code: string): Promise<WcaMe> {
  const payload = new URLSearchParams({ grant_type: "authorization_code", code, client_id: config.clientId, client_secret: config.clientSecret, redirect_uri: config.redirectUri });
  let accessToken = "";
  try {
    const tokenResponse = await fetch(WCA_TOKEN_URL, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" }, body: payload });
    if (!tokenResponse.ok) throw new Error("token");
    const token = await tokenResponse.json() as { access_token?: unknown };
    accessToken = typeof token.access_token === "string" ? token.access_token : "";
    if (!accessToken) throw new Error("token");
    const meResponse = await fetch(WCA_ME_URL, { headers: { Authorization: `Bearer ${accessToken}`, Accept: "application/json" } });
    if (!meResponse.ok) throw new Error("me");
    const body = await meResponse.json() as { me?: { id?: unknown; wca_id?: unknown; email?: unknown; name?: unknown; avatar?: unknown } };
    const me = body.me ?? {};
    return {
      userId: typeof me.id === "number" || typeof me.id === "string" ? String(me.id) : "",
      wcaId: me.wca_id,
      email: typeof me.email === "string" ? normalizeEmail(me.email) : "",
      name: typeof me.name === "string" ? me.name.trim() : "",
      avatarUrl: wcaAvatarUrl(me.avatar),
    };
  } catch {
    throw new WcaOAuthError("Không thể xác minh tài khoản WCA. Hãy thử liên kết lại.", "LINK_FAILED");
  } finally {
    accessToken = "";
  }
}

function loginCookieOptions(req: Request, maxAge: number) {
  return { httpOnly: true, path: WCA_LOGIN_COOKIE_PATH, sameSite: "lax" as const, secure: isSecureRequest(req), maxAge };
}

/** Bắt đầu đăng nhập bằng WCA: nonce nằm trong cookie httpOnly và trong `state`, callback so khớp hai giá trị. */
export function beginWcaLogin(req: Request, res: Response) {
  const config = getConfig();
  if (!config) throw new WcaOAuthError("WCA OAuth chưa được cấu hình trên máy chủ.", "NOT_CONFIGURED");
  const state = randomBytes(32).toString("base64url");
  res.cookie(WCA_LOGIN_COOKIE, state, loginCookieOptions(req, STATE_TTL_MS));
  const url = new URL(WCA_AUTHORIZE_URL);
  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("redirect_uri", config.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "public email");
  url.searchParams.set("state", state);
  return url.toString();
}

/** Trả `true` khi `state` khớp nonce đăng nhập trong cookie (tức callback này thuộc luồng đăng nhập, không phải liên kết). */
export function isWcaLoginCallback(req: Request, state: string) {
  const nonce = parseCookie(req.headers.cookie ?? "")[WCA_LOGIN_COOKIE];
  if (!nonce || !state) return false;
  const a = Buffer.from(nonce);
  const b = Buffer.from(state);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function clearWcaLoginCookie(req: Request, res: Response) {
  res.clearCookie(WCA_LOGIN_COOKIE, { ...loginCookieOptions(req, 0), maxAge: undefined });
}

/**
 * Đổi `code` lấy tài khoản WCA rồi tìm hoặc tạo tài khoản Cubivance tương ứng.
 * Chỉ khớp theo WCA ID đã xác minh; không bao giờ gộp theo email để người khác
 * không chiếm được tài khoản có sẵn.
 */
export async function completeWcaLogin(code: string) {
  const config = getConfig();
  if (!config) throw new WcaOAuthError("WCA OAuth chưa được cấu hình trên máy chủ.", "NOT_CONFIGURED");
  const me = await fetchWcaMe(config, code);
  let wcaId: string;
  try {
    wcaId = normalizeWcaId(me.wcaId);
  } catch {
    throw new WcaOAuthError("Tài khoản WCA này chưa có WCA ID.", "NO_WCA_ID");
  }
  const existing = await findCfopAccountByWcaId(wcaId);
  if (existing) {
    if (!existing.wcaVerifiedAt) {
      // WCA ID ghi từ trước khi có xác nhận (có thể do nhập tay): chỉ nhận khi email WCA cũng là email tài khoản.
      if (normalizeEmail(me.email) !== normalizeEmail(existing.email))
        throw new WcaOAuthError("WCA ID này chưa được WCA xác nhận cho tài khoản đang giữ.", "UNVERIFIED");
      await updateCfopAccountWcaId(existing.id, wcaId);
    }
    return (existing.avatarUrl || null) === me.avatarUrl ? existing : await updateCfopAccountAvatar(existing.id, me.avatarUrl);
  }
  if (!me.email || !me.email.includes("@")) throw new WcaOAuthError("WCA không trả về email.", "LINK_FAILED");
  if (await findCfopAccountByEmail(me.email)) {
    throw new WcaOAuthError("Email này đã có tài khoản Cubivance.", "EMAIL_TAKEN");
  }
  if (!(await isFeatureEnabled("signup"))) throw new WcaOAuthError(SIGNUP_CLOSED_MESSAGE, "SIGNUP_CLOSED");
  try {
    const account = await createCfopAccount({
      email: me.email,
      displayName: (me.name || me.email.split("@")[0]!).slice(0, 80),
      passwordHash: await hashPassword(randomBytes(32).toString("base64url")),
    });
    await updateCfopAccountWcaId(account.id, wcaId);
    return await updateCfopAccountAvatar(account.id, me.avatarUrl);
  } catch {
    throw new WcaOAuthError("Không thể tạo tài khoản từ WCA. Hãy thử lại.", "LINK_FAILED");
  }
}

export function wcaOAuthCallbackReturnPath(req: Request, outcome: "linked" | "error" | "login" | "loginError" | "loginEmail" | "loginNoId" | "loginLocked" | "loginUnverified" | "loginClosed") {
  const baseUrl = new URL(req.originalUrl, `${req.protocol}://${req.get("host")}`);
  return `${baseUrl.origin}/profile?wca=${outcome}`;
}
