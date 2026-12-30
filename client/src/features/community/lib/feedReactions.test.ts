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

describe("solve posts", () => {
  it("reads stored solve details and labels penalties", async () => {
    const { parseFeedAchievement } = await import("@shared/feed");
    const { feedSolveLabel } = await import("../components/FeedSolve");
    const parsed = parseFeedAchievement("solve", { eventId: "333", elapsedMs: 9840, penalty: "DNF", scramble: "R U", solution: "", moves: 0, splits: [] });
    expect(parsed).toMatchObject({ kind: "solve", penalty: "DNF" });
    expect(parseFeedAchievement("solve", { eventId: "333", elapsedMs: 1, scramble: "<b>" }).kind).toBe("text");
    expect(feedSolveLabel({ elapsedMs: 9840, penalty: "DNF" })).toBe("DNF(9.84)");
    expect(feedSolveLabel({ elapsedMs: 9840, penalty: "+2" })).toBe("11.84+");
  });

  it("does not treat sender-declared reconstructed endpoints as measured splits, even when legacy JSON contains them", async () => {
    const { parseFeedAchievement } = await import("@shared/feed");
    const solve = { eventId: "333", elapsedMs: 1800, penalty: "+2", scramble: "R U",
      solution: "U' R L' R' L R'", moves: 6, splits: [{ phase: "PLL", ms: 800 }] };
    expect(parseFeedAchievement("solve", { ...solve, source: "video" })).toEqual({ kind: "solve", ...solve, source: "video", splits: [] });
    expect(parseFeedAchievement("solve", { ...solve, source: "other" })).toEqual({ kind: "solve", ...solve });
    expect(parseFeedAchievement("solve", { ...solve, source: { claimed: "video" } })).toEqual({ kind: "solve", ...solve });
  });

  it("turns a timer history entry into per-phase splits", async () => {
    const { solveFromHistory } = await import("../components/FeedSolve");
    const entry = {
      id: "a", createdAt: 1, elapsedMs: 10000, inspectionMs: 0, input: "R U  F", inputKind: "scramble", moves: 40, penalty: "none",
      solution: "R U R'", note: "", tags: [], eventId: "333",
      phaseSplits: [{ phase: "Cross", markedAtMs: 2000, elapsedMs: 2000 }, { phase: "F2L", markedAtMs: 7000, elapsedMs: 7000 }],
    } as const;
    const solve = solveFromHistory({ ...entry, tags: [], phaseSplits: [...entry.phaseSplits] });
    expect(solve).toMatchObject({ scramble: "R U F", splits: [{ phase: "Cross", ms: 2000 }, { phase: "F2L", ms: 5000 }] });
    expect(solveFromHistory({ ...entry, tags: [], phaseSplits: [...entry.phaseSplits], source: "manual" })).toEqual(solve);
    expect(solveFromHistory({ ...entry, tags: [], phaseSplits: [...entry.phaseSplits], source: "video", eventId: "333oh" })).toBeNull();
    expect(solveFromHistory({ ...entry, tags: [], phaseSplits: [...entry.phaseSplits], source: "video", elapsedMs: 0 })).toBeNull();
    expect(solveFromHistory({ id: "b", createdAt: 1, elapsedMs: 1, inspectionMs: 0, input: "x", inputKind: "state", moves: 0, penalty: "none", solution: "", note: "", tags: [], phaseSplits: [] })).toBeNull();
  });
});
