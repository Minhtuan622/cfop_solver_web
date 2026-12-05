import { beforeEach, describe, expect, it } from "vitest";
import { EMPTY_SESSION } from "./manualSession";
import { clearVideoDraft, isEmptyDraft, readVideoDraft, writeVideoDraft } from "./sessionDraft";

beforeEach(() => window.localStorage.clear());

describe("video draft", () => {
  it("round-trips a draft without any video data", () => {
    const draft = { videoName: "solve.mp4", session: { ...EMPTY_SESSION, scramble: "R U", startMs: 5 } };
    writeVideoDraft(draft);
    expect(readVideoDraft()).toEqual(draft);
    expect(window.localStorage.getItem("cfop-video-draft-v1")).not.toMatch(/blob:/);
    clearVideoDraft();
    expect(readVideoDraft()).toBeNull();
  });

  it("ignores corrupt or foreign data", () => {
    window.localStorage.setItem("cfop-video-draft-v1", "{oops");
    expect(readVideoDraft()).toBeNull();
    window.localStorage.setItem("cfop-video-draft-v1", JSON.stringify({ version: 2, session: EMPTY_SESSION }));
    expect(readVideoDraft()).toBeNull();
  });

  it("tells an untouched session from a worked one", () => {
    expect(isEmptyDraft({ session: EMPTY_SESSION })).toBe(true);
    expect(isEmptyDraft({ session: { ...EMPTY_SESSION, scramble: "R" } })).toBe(false);
  });
});
