import { describe, expect, it } from "vitest";
import { applyReaction, reactionTotal } from "../components/FeedReactions";
import { pollPayload, pollReady } from "../components/FeedPoll";

describe("reaction counts", () => {
  it("adds, switches and removes a reaction without going below zero", () => {
    const start = { like: 2, haha: 0, wow: 1 };
    expect(applyReaction(start, null, "haha")).toEqual({ like: 2, haha: 1, wow: 1 });
    expect(applyReaction(start, "like", "wow")).toEqual({ like: 1, haha: 0, wow: 2 });
    expect(applyReaction(start, "haha", null)).toEqual({ like: 2, haha: 0, wow: 1 });
    expect(reactionTotal(start)).toBe(3);
  });
});

describe("poll draft", () => {
  it("drops blank options and needs two different ones", () => {
    expect(pollPayload([" CFOP ", "", "Roux"])).toEqual(["CFOP", "Roux"]);
    expect(pollReady(["CFOP", ""])).toBe(false);
    expect(pollReady(["CFOP", "cfop"])).toBe(false);
    expect(pollReady(["CFOP", "Roux"])).toBe(true);
    expect(pollReady(null)).toBe(true);
  });
});
