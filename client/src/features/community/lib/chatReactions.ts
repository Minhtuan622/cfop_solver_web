import type { FeedReaction, FeedReactionCounts } from "@shared/feed";
import { applyReaction } from "../components/FeedReactions";

type ReactableMessage = { id: number; reactions: FeedReactionCounts; myReaction: FeedReaction | null };
type MessagePages<T extends ReactableMessage> = { pages: { messages: T[] }[] };

/** Đổi cảm xúc của mình trên một tin trong bộ đệm ngay khi bấm, trước khi máy chủ trả lời. */
export function withMessageReaction<T extends ReactableMessage, D extends MessagePages<T>>(
  data: D | undefined,
  messageId: number,
  next: FeedReaction | null,
): D | undefined {
  if (!data) return data;
  return {
    ...data,
    pages: data.pages.map(page => ({
      ...page,
      messages: page.messages.map(message =>
        message.id === messageId
          ? { ...message, myReaction: next, reactions: applyReaction(message.reactions, message.myReaction, next) }
          : message,
      ),
    })),
  };
}
