import { createHash, randomBytes } from "node:crypto";
import { parseCookie } from "cookie";
import type { Request, Response } from "express";
import { isSecureRequest } from "../_core/cookies";

/**
 * Khách của phòng Multiplayer không có tài khoản: chỉ có một mã ngẫu nhiên giữ chỗ trong phòng.
 * Web giữ mã trong cookie httpOnly; app native không giữ cookie chéo origin nên gửi qua header.
 */
export const GUEST_COOKIE = "cfop_room_guest";
export const GUEST_HEADER = "x-cfop-guest";
export const GUEST_KEEP_MS = 7 * 24 * 60 * 60 * 1000;

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{32,64}$/;

export function readGuestToken(req: Pick<Request, "headers">): string | null {
  const header = req.headers?.[GUEST_HEADER];
  const value = typeof header === "string" && header ? header : parseCookie(req.headers?.cookie ?? "")[GUEST_COOKIE];
  return value && TOKEN_PATTERN.test(value) ? value : null;
}

export const hashGuestToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** Giữ mã cũ của trình duyệt này (vào lại đúng chỗ), chưa có thì cấp mới; gia hạn cookie. */
export function issueGuestToken(req: Request, res: Response): string {
  const token = readGuestToken(req) ?? randomBytes(32).toString("base64url");
  res.cookie(GUEST_COOKIE, token, { httpOnly: true, path: "/api", sameSite: "lax", secure: isSecureRequest(req), maxAge: GUEST_KEEP_MS });
  return token;
}
