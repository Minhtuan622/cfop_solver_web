import { describe, expect, it } from "vitest";
import { withMessageReaction } from "./chatReactions";

describe("chat reactions in the cache", () => {
  const data = {
    pageParams: [undefined],
    pages: [{ nextCursor: null, messages: [
      { id: 5, reactions: { like: 1, haha: 0, wow: 0 }, myReaction: null },
      { id: 4, reactions: { like: 1, haha: 0, wow: 0 }, myReaction: "like" as const },
    ] }],
  };

  it("adds, changes and removes only your own reaction on that message", () => {
    const added = withMessageReaction(data, 5, "haha");
    expect(added?.pages[0]!.messages[0]).toEqual({ id: 5, reactions: { like: 1, haha: 1, wow: 0 }, myReaction: "haha" });
    expect(added?.pages[0]!.messages[1]).toBe(data.pages[0]!.messages[1]);
    const changed = withMessageReaction(data, 4, "wow");
    expect(changed?.pages[0]!.messages[1]).toEqual({ id: 4, reactions: { like: 0, haha: 0, wow: 1 }, myReaction: "wow" });
    const removed = withMessageReaction(data, 4, null);
    expect(removed?.pages[0]!.messages[1]).toEqual({ id: 4, reactions: { like: 0, haha: 0, wow: 0 }, myReaction: null });
    expect(withMessageReaction(undefined, 4, null)).toBeUndefined();
  });
});
