import { TRPCError } from "@trpc/server";
import { findAccountLock } from "../db";

export const ACCOUNT_LOCKED_MESSAGE = "Tài khoản này đã bị khoá vì vi phạm quy định cộng đồng.";

/** Email quản trị cộng đồng, đặt trong biến môi trường CFOP_ADMIN_EMAILS (nhiều email cách nhau bằng dấu phẩy). */
export function communityAdminEmails(value = process.env.CFOP_ADMIN_EMAILS ?? "") {
  return new Set(value.split(",").map(email => email.trim().toLocaleLowerCase("en-US")).filter(Boolean));
}

export function isCommunityAdminEmail(email: string, value?: string) {
  return communityAdminEmails(value).has(email.trim().toLocaleLowerCase("en-US"));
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
