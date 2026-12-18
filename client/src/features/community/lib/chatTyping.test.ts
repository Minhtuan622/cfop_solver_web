import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CHAT_TYPING_SEND_MS,
  CHAT_TYPING_VISIBLE_MS,
  clearTyping,
  createTypingNotifier,
  noteTyping,
  resetChatTyping,
  typingPeople,
} from "./chatTyping";

describe("chat typing", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    resetChatTyping();
  });
  afterEach(() => vi.useRealTimers());

  it("shows who is typing per conversation and keeps the list stable between reads", () => {
    noteTyping(7, { id: 2, name: "Minh" });
    noteTyping(8, { id: 3, name: "Lan" });
    expect(typingPeople(7)).toEqual([{ id: 2, name: "Minh" }]);
    expect(typingPeople(7)).toBe(typingPeople(7));
    expect(typingPeople(9)).toEqual([]);
  });

  it("forgets a typist after a few quiet seconds, unless they keep typing", () => {
    noteTyping(7, { id: 2, name: "Minh" });
    vi.advanceTimersByTime(CHAT_TYPING_VISIBLE_MS - 1_000);
    noteTyping(7, { id: 2, name: "Minh" });
    vi.advanceTimersByTime(CHAT_TYPING_VISIBLE_MS - 1_000);
    expect(typingPeople(7)).toHaveLength(1);
    vi.advanceTimersByTime(1_100);
    expect(typingPeople(7)).toEqual([]);
  });

  it("stops showing someone as soon as their message arrives", () => {
    noteTyping(7, { id: 2, name: "Minh" });
    noteTyping(7, { id: 3, name: "Lan" });
    clearTyping(7, 2);
    expect(typingPeople(7)).toEqual([{ id: 3, name: "Lan" }]);
  });

  it("tells the server at most once every few seconds while typing", () => {
    let now = 0;
    const send = vi.fn();
    const notifier = createTypingNotifier(send, () => now);
    now = 10_000;
    notifier.typed();
    notifier.typed();
    expect(send).toHaveBeenCalledTimes(1);
    now += CHAT_TYPING_SEND_MS;
    notifier.typed();
    expect(send).toHaveBeenCalledTimes(2);
    notifier.reset();
    notifier.typed();
    expect(send).toHaveBeenCalledTimes(3);
  });
});
