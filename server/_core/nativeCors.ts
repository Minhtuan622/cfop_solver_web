import type { RequestHandler } from "express";

/** Origin của WebView trong app Capacitor (Android dùng https://localhost, iOS dùng capacitor://localhost). */
export const NATIVE_APP_ORIGINS = ["https://localhost", "capacitor://localhost", "http://localhost", "ionic://localhost"];

/**
 * CORS chỉ mở cho origin của app native. Không bật `credentials`: app xác thực bằng header
 * Authorization nên cookie không cần gửi chéo origin, và origin web khác vẫn bị chặn như cũ.
 */
export function nativeCors(extraOrigins: readonly string[] = []): RequestHandler {
  const allowed = new Set([...NATIVE_APP_ORIGINS, ...extraOrigins]);
  return (req, res, next) => {
    const origin = req.headers.origin;
    if (!origin || !allowed.has(origin)) return next();
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "authorization,content-type,content-encoding,x-cfop-client,x-cfop-guest,trpc-accept");
    res.setHeader("Access-Control-Expose-Headers", "x-cfop-session-token");
    res.setHeader("Access-Control-Max-Age", "600");
    if (req.method === "OPTIONS") {
      res.status(204).end();
      return;
    }
    next();
  };
}
