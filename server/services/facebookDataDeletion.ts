import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { Express } from "express";
import { urlencoded } from "express";
import { rateLimit } from "express-rate-limit";
import { proxyTrustEnabled } from "../_core/proxy";
import { clientAddress } from "../infrastructure/rateLimit";
import {
  deleteCfopAccount,
  findCfopAccountById,
  findCfopIdentity,
  listCfopIdentities,
  unlinkCfopIdentity,
} from "../db";
import { configuredFacebookApp } from "./facebookAuth";

/**
 * Data Deletion Request Callback của Meta: khi người dùng gỡ app trong cài đặt Facebook và bấm gửi yêu cầu xóa,
 * Facebook POST `signed_request` (ký HMAC-SHA256 bằng app secret) tới đây. Ta xóa dữ liệu nhận từ Facebook rồi trả về
 * mã xác nhận cùng đường dẫn trang trạng thái, đúng định dạng Meta yêu cầu.
 *
 * Tài khoản được tạo bằng chính lần đăng nhập Facebook đó và không có cách đăng nhập nào khác (Google, WCA) thì xóa hẳn;
 * còn lại chỉ gỡ liên kết Facebook để không xóa nhầm tài khoản người dùng vẫn đăng nhập bằng cách khác.
 */
export const FACEBOOK_DATA_DELETION_PATH = "/api/facebook/data-deletion";

/** Hai mốc tạo cách nhau trong khoảng này coi như tài khoản sinh ra từ lần đăng nhập Facebook đầu tiên. */
const CREATED_TOGETHER_MS = 2 * 60 * 1000;

function base64UrlDecode(value: string) {
  return Buffer.from(value.replace(/-/g, "+").replace(/_/g, "/"), "base64");
}

export function parseFacebookSignedRequest(
  signedRequest: string,
  appSecret: string
): { user_id: string } | null {
  if (
    !appSecret ||
    typeof signedRequest !== "string" ||
    signedRequest.length > 4096
  )
    return null;
  const [encodedSignature, encodedPayload, ...rest] = signedRequest.split(".");
  if (!encodedSignature || !encodedPayload || rest.length) return null;
  const expected = createHmac("sha256", appSecret)
    .update(encodedPayload)
    .digest();
  const actual = base64UrlDecode(encodedSignature);
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected))
    return null;
  try {
    const payload = JSON.parse(
      base64UrlDecode(encodedPayload).toString("utf8")
    ) as { algorithm?: unknown; user_id?: unknown };
    if (
      typeof payload.algorithm !== "string" ||
      payload.algorithm.toUpperCase() !== "HMAC-SHA256"
    )
      return null;
    if (
      typeof payload.user_id !== "string" ||
      !/^\d{1,32}$/.test(payload.user_id)
    )
      return null;
    return { user_id: payload.user_id };
  } catch {
    return null;
  }
}

export type FacebookDeletionOutcome = "none" | "unlinked" | "account-deleted";

export async function deleteFacebookUserData(
  facebookUserId: string
): Promise<FacebookDeletionOutcome> {
  const identity = await findCfopIdentity("facebook", facebookUserId);
  if (!identity) return "none";
  const account = await findCfopAccountById(identity.accountId);
  const others = (await listCfopIdentities(identity.accountId)).filter(
    row => row.provider !== "facebook"
  );
  const createdByFacebook =
    account !== null &&
    account !== undefined &&
    Math.abs(
      new Date(account.createdAt).getTime() -
        new Date(identity.createdAt).getTime()
    ) <= CREATED_TOGETHER_MS;
  if (account && createdByFacebook && others.length === 0 && !account.wcaId) {
    await deleteCfopAccount(account.id);
    return "account-deleted";
  }
  await unlinkCfopIdentity(identity.accountId, "facebook");
  return "unlinked";
}

function statusBaseUrl(req: {
  protocol: string;
  get(name: string): string | undefined;
}) {
  const configured = process.env.CFOP_APP_URL?.trim().replace(/\/$/, "");
  if (configured) return configured;
  return `${req.protocol}://${req.get("host") ?? "localhost"}`;
}

const limiter = rateLimit({
  windowMs: 60_000,
  limit: 30,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  keyGenerator: req => `fb-deletion:${clientAddress(req, proxyTrustEnabled())}`,
  validate: false,
});

export function registerFacebookDataDeletionRoute(app: Express) {
  app.post(
    FACEBOOK_DATA_DELETION_PATH,
    limiter,
    urlencoded({ extended: false, limit: "16kb" }),
    async (req, res) => {
      const parsed = parseFacebookSignedRequest(
        String(req.body?.signed_request ?? ""),
        configuredFacebookApp().appSecret
      );
      if (!parsed) {
        res.status(400).json({ error: "invalid_signed_request" });
        return;
      }
      try {
        const outcome = await deleteFacebookUserData(parsed.user_id);
        const code = randomBytes(9).toString("base64url");
        console.log(`[FacebookDataDeletion] ${code} ${outcome}`);
        res.json({
          url: `${statusBaseUrl(req)}/data-deletion?code=${encodeURIComponent(code)}`,
          confirmation_code: code,
        });
      } catch (error) {
        console.error(
          "[FacebookDataDeletion] failed",
          error instanceof Error ? error.message : error
        );
        res.status(500).json({ error: "deletion_failed" });
      }
    }
  );
}
