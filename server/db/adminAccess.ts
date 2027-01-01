import { eq, inArray } from "drizzle-orm";
import { cfopAccountIdentities, cfopAccounts } from "../../drizzle/schema";
import { requireDb } from "./core";

/** Tài khoản đứng sau các email quản trị: email chính, và email Google/Facebook đã liên kết. */
export async function findAccountsByAnyEmail(emails: string[]) {
  if (emails.length === 0) return [];
  const db = await requireDb();
  const [primary, linked] = await Promise.all([
    db.select({ id: cfopAccounts.id, displayName: cfopAccounts.displayName, email: cfopAccounts.email })
      .from(cfopAccounts).where(inArray(cfopAccounts.email, emails)),
    db.select({ id: cfopAccounts.id, displayName: cfopAccounts.displayName, email: cfopAccountIdentities.email, provider: cfopAccountIdentities.provider })
      .from(cfopAccountIdentities)
      .innerJoin(cfopAccounts, eq(cfopAccounts.id, cfopAccountIdentities.accountId))
      .where(inArray(cfopAccountIdentities.email, emails)),
  ]);
  return [...primary.map(row => ({ ...row, provider: "primary" })), ...linked];
}
