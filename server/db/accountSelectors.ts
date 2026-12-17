import { sql } from "drizzle-orm";
import { cfopAccounts } from "../../drizzle/schema";

/** Ảnh tự tải lên (nếu có) đè ảnh WCA; mọi chỗ hiện avatar đều lấy qua biểu thức này. */
export const effectiveAvatarUrl = sql<string>`IF(${cfopAccounts.customAvatarAt} IS NULL, ${cfopAccounts.avatarUrl}, CONCAT('/api/avatar/', ${cfopAccounts.id}, '?v=', ${cfopAccounts.customAvatarAt}))`;

export const cfopAccountPublicSelect = {
  id: cfopAccounts.id,
  email: cfopAccounts.email,
  displayName: cfopAccounts.displayName,
  bio: cfopAccounts.bio,
  avatarUrl: effectiveAvatarUrl,
  goalMs: cfopAccounts.goalMs,
  wcaId: cfopAccounts.wcaId,
  createdAt: cfopAccounts.createdAt,
  lastSignedIn: cfopAccounts.lastSignedIn,
};

export const cfopAccountWcaSelect = {
  id: cfopAccounts.id,
  wcaId: cfopAccounts.wcaId,
  displayName: cfopAccounts.displayName,
  avatarUrl: effectiveAvatarUrl,
};
