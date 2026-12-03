import { randomBytes, timingSafeEqual } from "node:crypto";
import { parseCookie } from "cookie";
import type { Express, Request, Response } from "express";
import { rateLimit } from "express-rate-limit";
import { markCfopAccountSignedIn } from "../db";
import { AUTH_RATE_LIMITS } from "../_core/trpc";
import { isSecureRequest } from "../_core/cookies";
import { proxyTrustEnabled } from "../_core/proxy";
import { clientAddress } from "../infrastructure/rateLimit";
import { normalizeEmail, createCfopAccountBrowserSession } from "./cfopAccountAuth";
import { configuredFacebookApp, verifyFacebookAccessToken } from "./facebookAuth";
import { configuredGoogleClientId, verifyGoogleIdToken } from "./googleAuth";
import { beginWcaLogin } from "./wcaOAuth";

/**
 * Đăng nhập OAuth cho app native. Bước đăng nhập chạy trong trình duyệt hệ thống (Google chặn OAuth
 * trong WebView), xong thì app được mở lại bằng deep link kèm mã dùng một lần. App đổi mã đó lấy token
 * phiên, nên token dài hạn không bao giờ nằm trong URL.
 */
export const NATIVE_APP_SCHEME = "com.minhtuan622.cfopsolver";
export const NATIVE_LOGIN_COOKIE = "cfop_native_login";
const CODE_TTL_MS = 60_000;
const LOGIN_TTL_MS = 10 * 60_000;

const codes = new Map<string, { token: string; expires: number }>();

export function issueNativeCode(sessionToken: string) {
  const now = Date.now();
  for (const [code, entry] of codes) if (entry.expires <= now) codes.delete(code);
  const code = randomBytes(24).toString("base64url");
  codes.set(code, { token: sessionToken, expires: now + CODE_TTL_MS });
  return code;
}

export function consumeNativeCode(code: string) {
  const entry = codes.get(code);
  codes.delete(code);
  return entry && entry.expires > Date.now() ? entry.token : null;
}

export const nativeRedirect = (params: { code?: string; error?: string }) =>
  `${NATIVE_APP_SCHEME}://auth?${new URLSearchParams(params.code ? { code: params.code } : { error: params.error ?? "error" })}`;

const cookieOptions = (req: Request, maxAge: number) => ({
  httpOnly: true,
  path: "/api",
  sameSite: "lax" as const,
  secure: isSecureRequest(req),
  maxAge,
});

/** Nonce của lần đăng nhập native đang chạy trong trình duyệt này (null nếu đây là đăng nhập web thường). */
export function nativeLoginNonce(req: Request) {
  return parseCookie(req.headers.cookie ?? "")[NATIVE_LOGIN_COOKIE] ?? null;
}

export function finishNativeLogin(req: Request, res: Response, sessionToken: string | null) {
  res.clearCookie(NATIVE_LOGIN_COOKIE, { ...cookieOptions(req, 0), maxAge: undefined });
  const target = nativeRedirect(sessionToken ? { code: issueNativeCode(sessionToken) } : { error: "login" });
  // Trang HTML thay vì 302: một số trình duyệt bỏ qua redirect HTTP tới scheme tùy chỉnh.
  const href = target.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
  res.setHeader("Cache-Control", "no-store");
  res.type("html").send(`<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="0;url=${href}"><title>CFOP Solver Studio</title></head><body style="font-family:system-ui,sans-serif;padding:2rem;text-align:center"><p><a href="${href}">Mở ứng dụng / Open the app</a></p><script>location.replace(${JSON.stringify(target).replace(/</g, "\\u003c")});</script></body></html>`);
}

function sameNonce(a: string | null, b: string) {
  if (!a || !b) return false;
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

const origin = (req: Request) => `${req.protocol}://${req.get("host")}`;

function authorizeUrl(provider: string, req: Request, nonce: string) {
  const redirectUri = `${origin(req)}/api/native-auth/callback`;
  if (provider === "google") {
    const clientId = configuredGoogleClientId();
    if (!clientId) return null;
    const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    url.search = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: "id_token",
      scope: "openid email profile",
      nonce,
      state: nonce,
      prompt: "select_account",
    }).toString();
    return url.toString();
  }
  if (provider === "facebook") {
    const { appId, appSecret } = configuredFacebookApp();
    if (!appId || !appSecret) return null;
    const url = new URL("https://www.facebook.com/v19.0/dialog/oauth");
    url.search = new URLSearchParams({ client_id: appId, redirect_uri: redirectUri, response_type: "token", scope: "email", state: nonce }).toString();
    return url.toString();
  }
  return null;
}

// Fragment (#id_token=…) không tới được server, nên trang này đọc nó rồi POST về /complete.
const CALLBACK_PAGE = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>CFOP Solver Studio</title></head><body style="font-family:system-ui,sans-serif;padding:2rem;text-align:center"><p id="m">Đang quay lại ứng dụng… / Returning to the app…</p><script>
(function(){var p=new URLSearchParams(location.hash.slice(1));var fail="${NATIVE_APP_SCHEME}://auth?error=login";
var provider=p.get("id_token")?"google":p.get("access_token")?"facebook":"";
if(!provider){location.replace(fail);return;}
fetch("/api/native-auth/complete",{method:"POST",headers:{"content-type":"application/json"},credentials:"same-origin",body:JSON.stringify({provider:provider,token:p.get("id_token")||p.get("access_token"),state:p.get("state")||""})})
.then(function(r){return r.json()}).then(function(b){location.replace(b.redirect||fail)}).catch(function(){location.replace(fail)});})();
</script></body></html>`;

export function registerNativeAuthRoutes(app: Express) {
  const limiter = rateLimit({
    windowMs: AUTH_RATE_LIMITS.login.address.windowMs,
    limit: AUTH_RATE_LIMITS.login.address.limit,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    keyGenerator: req => `native-auth:${clientAddress(req, proxyTrustEnabled())}`,
    validate: false,
    message: { message: "rate_limited" },
  });

  app.get("/api/native-auth/start", limiter, (req, res) => {
    const provider = typeof req.query.provider === "string" ? req.query.provider : "";
    const nonce = randomBytes(32).toString("base64url");
    let target: string | null = null;
    try {
      if (provider === "wca") {
        res.cookie(NATIVE_LOGIN_COOKIE, nonce, cookieOptions(req, LOGIN_TTL_MS));
        res.redirect(beginWcaLogin(req, res));
        return;
      }
      target = authorizeUrl(provider, req, nonce);
    } catch {
      target = null;
    }
    if (!target) {
      res.redirect(nativeRedirect({ error: "not_configured" }));
      return;
    }
    res.cookie(NATIVE_LOGIN_COOKIE, nonce, cookieOptions(req, LOGIN_TTL_MS));
    res.redirect(target);
  });

  app.get("/api/native-auth/callback", limiter, (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.type("html").send(CALLBACK_PAGE);
  });

  app.post("/api/native-auth/complete", limiter, async (req, res) => {
    const body = (req.body ?? {}) as { provider?: unknown; token?: unknown; state?: unknown };
    const nonce = nativeLoginNonce(req);
    res.clearCookie(NATIVE_LOGIN_COOKIE, { ...cookieOptions(req, 0), maxAge: undefined });
    const fail = () => res.json({ redirect: nativeRedirect({ error: "login" }) });
    if (typeof body.token !== "string" || typeof body.state !== "string" || !sameNonce(nonce, body.state)) return fail();
    try {
      // Import trễ để tránh vòng phụ thuộc giữa router và service.
      const { resolveOAuthAccount } = await import("../routers/account");
      const identity = body.provider === "google" ? await verifyGoogleIdToken(body.token) : body.provider === "facebook" ? await verifyFacebookAccessToken(body.token) : null;
      if (!identity) return fail();
      const accountId = await resolveOAuthAccount(body.provider as "google" | "facebook", { ...identity, email: normalizeEmail(identity.email) });
      await markCfopAccountSignedIn(accountId);
      const sessionToken = await createCfopAccountBrowserSession(req, res, accountId);
      res.json({ redirect: nativeRedirect({ code: issueNativeCode(sessionToken) }) });
    } catch {
      fail();
    }
  });

  app.post("/api/native-auth/exchange", limiter, (req, res) => {
    const code = typeof (req.body as { code?: unknown } | undefined)?.code === "string" ? (req.body as { code: string }).code : "";
    const token = code ? consumeNativeCode(code) : null;
    if (!token) {
      res.status(400).json({ message: "invalid_code" });
      return;
    }
    res.setHeader("Cache-Control", "no-store");
    res.json({ token });
  });
}
