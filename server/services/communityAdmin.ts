import { TRPCError } from "@trpc/server";
import { findAccountLock, listCfopIdentities } from "../db";

export const ACCOUNT_LOCKED_MESSAGE = "Tài khoản này đã bị khoá vì vi phạm quy định cộng đồng.";

/** Email quản trị cộng đồng, đặt trong biến môi trường CFOP_ADMIN_EMAILS (nhiều email cách nhau bằng dấu phẩy). */
export function communityAdminEmails(value = process.env.CFOP_ADMIN_EMAILS ?? "") {
  return new Set(value.split(",").map(email => email.trim().toLocaleLowerCase("en-US")).filter(Boolean));
}

export function isCommunityAdminEmail(email: string, value?: string) {
  return communityAdminEmails(value).has(email.trim().toLocaleLowerCase("en-US"));
}

/**
 * Quản trị viên khi email chính, hoặc email của Google/Facebook đã liên kết, nằm trong CFOP_ADMIN_EMAILS.
 * Email chính có thể là email WCA hay email đăng ký ban đầu, nên chỉ so email chính là chưa đủ.
 */
export async function isCommunityAdminAccount(account: { id: number; email: string }, value?: string) {
  const admins = communityAdminEmails(value);
  if (admins.size === 0) return false;
  if (admins.has(account.email.trim().toLocaleLowerCase("en-US"))) return true;
  const identities = await listCfopIdentities(account.id);
  return identities.some(identity => admins.has(identity.email.trim().toLocaleLowerCase("en-US")));
}

export function accountLockedError() {
  return new TRPCError({ code: "FORBIDDEN", message: ACCOUNT_LOCKED_MESSAGE, cause: { accountLocked: true } });
}

export function isAccountLockedError(error: unknown) {
  return error instanceof TRPCError && error.message === ACCOUNT_LOCKED_MESSAGE;
}

/** Gọi trước khi mở phiên đăng nhập: tài khoản bị khoá thì không cho vào bằng bất kỳ cách nào. */
export async function assertAccountNotLocked(accountId: number) {
  const lock = await findAccountLock(accountId);
  if (lock?.lockedAt) throw accountLockedError();
}
