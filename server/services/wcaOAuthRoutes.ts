import type { Express } from "express";
import { markCfopAccountSignedIn } from "../db";
import { proxyTrustEnabled } from "../_core/proxy";
import { rateLimit } from "express-rate-limit";
import { AUTH_RATE_LIMITS } from "../_core/trpc";
import { clientAddress } from "../infrastructure/rateLimit";
import { createCfopAccountBrowserSession, getCfopAccountFromRequest } from "./cfopAccountAuth";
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
