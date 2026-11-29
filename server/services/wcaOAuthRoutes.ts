import type { Express } from "express";
import { markCfopAccountSignedIn } from "../db";
import { proxyTrustEnabled } from "../_core/proxy";
import { AUTH_RATE_LIMITS, authRateLimiter } from "../_core/trpc";
import { clientAddress } from "../infrastructure/rateLimit";
import { createCfopAccountBrowserSession, getCfopAccountFromRequest } from "./cfopAccountAuth";
import { clearWcaLoginCookie, completeWcaLogin, completeWcaOAuth, isWcaLoginCallback, WcaOAuthError, wcaOAuthCallbackReturnPath } from "./wcaOAuth";

function firstQueryValue(value: unknown) {
  return typeof value === "string" ? value : "";
}

export function registerWcaOAuthRoutes(app: Express) {
  // Một redirect URI duy nhất cho cả hai luồng: đăng nhập (nonce trong cookie) và liên kết (state trong DB).
  app.get("/api/wca/oauth/callback", async (req, res) => {
    const limit = authRateLimiter.consume(`wca-callback:address:${clientAddress(req, proxyTrustEnabled())}`, AUTH_RATE_LIMITS.login.address);
    if (!limit.allowed) {
      res.setHeader("Retry-After", String(Math.ceil(limit.retryAfterMs / 1000)));
      res.redirect(wcaOAuthCallbackReturnPath(req, "error"));
      return;
    }
    const code = firstQueryValue(req.query.code);
    const state = firstQueryValue(req.query.state);

    if (isWcaLoginCallback(req, state)) {
      clearWcaLoginCookie(req, res);
      if (!code) {
        res.redirect(wcaOAuthCallbackReturnPath(req, "loginError"));
        return;
      }
      try {
        const account = await completeWcaLogin(code);
        await markCfopAccountSignedIn(account.id);
        await createCfopAccountBrowserSession(req, res, account.id);
        res.redirect(wcaOAuthCallbackReturnPath(req, "login"));
      } catch (error) {
        const reason = error instanceof WcaOAuthError ? error.code : "";
        res.redirect(wcaOAuthCallbackReturnPath(req, reason === "EMAIL_TAKEN" ? "loginEmail" : reason === "NO_WCA_ID" ? "loginNoId" : "loginError"));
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
