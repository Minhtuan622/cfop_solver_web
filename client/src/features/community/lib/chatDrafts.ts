import type { FeedMention } from "@shared/feed";

export type ChatDraft = { text: string; mentions: readonly FeedMention[] };

/**
 * Tin đang gõ dở của từng cuộc trò chuyện, chỉ giữ trong lần mở trang này. Khoá có cả tài khoản để
 * đổi người dùng trên cùng máy không thấy nháp của nhau.
 */
const drafts = new Map<string, ChatDraft>();
const EMPTY: ChatDraft = { text: "", mentions: [] };

const keyOf = (accountId: number, conversationId: number) => `${accountId}:${conversationId}`;

export function readChatDraft(accountId: number | null, conversationId: number): ChatDraft {
  return accountId === null ? EMPTY : drafts.get(keyOf(accountId, conversationId)) ?? EMPTY;
}

export function writeChatDraft(accountId: number | null, conversationId: number, draft: ChatDraft) {
  if (accountId === null) return;
  if (draft.text.trim()) drafts.set(keyOf(accountId, conversationId), draft);
  else drafts.delete(keyOf(accountId, conversationId));
}
