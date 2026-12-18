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

describe("mention helpers", () => {
  it("finds the @word before the caret", async () => {
    const { mentionQueryAt, insertMention } = await import("../components/FeedMentions");
    expect(mentionQueryAt("chào @Ng", 8)).toEqual({ start: 5, query: "Ng" });
    expect(mentionQueryAt("mail@abc", 8)).toBeNull();
    expect(mentionQueryAt("@a\nb", 4)).toBeNull();
    expect(insertMention("chào @Ng ơi", 5, 8, "Người 7")).toEqual({ value: "chào @Người 7  ơi", caret: 14 });
  });

  it("splits text into mention links and keeps only named people", async () => {
    const { splitMentions, mentionsInText } = await import("@shared/feed");
    const people = [{ id: 1, name: "An" }, { id: 2, name: "An Bình" }, { id: 3, name: "Chi" }];
    expect(mentionsInText("@An Bình ơi @An", people).map(person => person.id)).toEqual([1, 2]);
    expect(splitMentions("hi @An Bình!", people)).toEqual([{ text: "hi " }, { text: "@An Bình", mention: people[1] }, { text: "!" }]);
  });
});
