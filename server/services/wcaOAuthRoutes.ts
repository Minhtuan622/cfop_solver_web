import type { Express } from "express";
import { markCfopAccountSignedIn } from "../db";
import { proxyTrustEnabled } from "../_core/proxy";
import { rateLimit } from "express-rate-limit";
import { AUTH_RATE_LIMITS } from "../_core/trpc";
import { clientAddress } from "../infrastructure/rateLimit";
import { createCfopAccountBrowserSession, getCfopAccountFromRequest } from "./cfopAccountAuth";
import { isAccountLockedError } from "./communityAdmin";
import { finishNativeLogin, nativeLoginNonce } from "./nativeAuth";
import { clearWcaLoginCookie, completeWcaLogin, completeWcaOAuth, isWcaLoginCallback, WcaOAuthError, wcaOAuthCallbackReturnPath } from "./wcaOAuth";

function firstQueryValue(value: unknown) {
  return typeof value === "string" ? value : "";
}

const callbackLimiter = rateLimit({
  windowMs: AUTH_RATE_LIMITS.login.address.windowMs,
  limit: AUTH_RATE_LIMITS.login.address.limit,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  keyGenerator: req => `wca-callback:${clientAddress(req, proxyTrustEnabled())}`,
  validate: false,
  handler: (req, res) => {
    res.redirect(wcaOAuthCallbackReturnPath(req, "error"));
  },
});

export function registerWcaOAuthRoutes(app: Express) {
  // Một redirect URI duy nhất cho cả hai luồng: đăng nhập (nonce trong cookie) và liên kết (state trong DB).
  app.get("/api/wca/oauth/callback", callbackLimiter, async (req, res) => {
    const code = firstQueryValue(req.query.code);
    const state = firstQueryValue(req.query.state);

    if (isWcaLoginCallback(req, state)) {
      clearWcaLoginCookie(req, res);
      const native = Boolean(nativeLoginNonce(req));
      if (!code) {
        if (native) return finishNativeLogin(req, res, null);
        res.redirect(wcaOAuthCallbackReturnPath(req, "loginError"));
        return;
      }
      try {
        const account = await completeWcaLogin(code);
        await markCfopAccountSignedIn(account.id);
        const sessionToken = await createCfopAccountBrowserSession(req, res, account.id);
        if (native) return finishNativeLogin(req, res, sessionToken);
        res.redirect(wcaOAuthCallbackReturnPath(req, "login"));
      } catch (error) {
        if (native) return finishNativeLogin(req, res, null);
        const reason = error instanceof WcaOAuthError ? error.code : "";
        if (isAccountLockedError(error)) return res.redirect(wcaOAuthCallbackReturnPath(req, "loginLocked"));
        res.redirect(wcaOAuthCallbackReturnPath(req, reason === "EMAIL_TAKEN" ? "loginEmail" : reason === "NO_WCA_ID" ? "loginNoId" : reason === "UNVERIFIED" ? "loginUnverified" : reason === "SIGNUP_CLOSED" ? "loginClosed" : "loginError"));
      }
      return;
    }

    const account = await getCfopAccountFromRequest(req);
    if (!code || !state || !account) {
      res.redirect(wcaOAuthCallbackReturnPath(req, "error"));
      return;
    }
    try {
      await completeWcaOAuth({ code, state, activeAccountId: account.id });
      res.redirect(wcaOAuthCallbackReturnPath(req, "linked"));
    } catch {
      res.redirect(wcaOAuthCallbackReturnPath(req, "error"));
    }
  });
}
