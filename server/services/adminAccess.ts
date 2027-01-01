import { findAccountsByAnyEmail } from "../db/adminAccess";
import { communityAdminEmails } from "./communityAdmin";

export type AdminHolder = {
  email: string;
  accounts: { id: number; displayName: string; via: string[] }[];
};

/** Mỗi email trong CFOP_ADMIN_EMAILS đang thuộc về tài khoản nào. */
export async function listAdminHolders(value?: string): Promise<AdminHolder[]> {
  const emails = [...communityAdminEmails(value)];
  const rows = await findAccountsByAnyEmail(emails);
  return emails.map(email => {
    const accounts = new Map<number, AdminHolder["accounts"][number]>();
    for (const row of rows) {
      if (row.email.trim().toLocaleLowerCase("en-US") !== email) continue;
      const found = accounts.get(row.id) ?? { id: row.id, displayName: row.displayName, via: [] };
      if (!found.via.includes(row.provider)) found.via.push(row.provider);
      accounts.set(row.id, found);
    }
    return { email, accounts: [...accounts.values()] };
  });
}

/** Che bớt để ghi log: đủ nhận ra hộp thư mà không in trọn địa chỉ. */
export function maskEmail(email: string) {
  const [name = "", domain = ""] = email.split("@");
  return `${name.slice(0, 2)}***@${domain}`;
}

/** Ghi lúc máy chủ khởi động, để chủ web kiểm được quyền quản trị đang thuộc về ai. */
export async function logAdminAccess() {
  try {
    const holders = await listAdminHolders();
    if (holders.length === 0) {
      console.warn("[Admin] CFOP_ADMIN_EMAILS is empty, nobody has admin access.");
      return;
    }
    for (const holder of holders) {
      const owners = holder.accounts.map(account => `#${account.id} (${account.via.join(", ")})`).join(", ");
      console.log(`[Admin] ${maskEmail(holder.email)}: ${owners || "no account uses this email"}`);
    }
  } catch (error) {
    console.warn("[Admin] Could not check admin access:", error instanceof Error ? error.message : error);
  }
}
