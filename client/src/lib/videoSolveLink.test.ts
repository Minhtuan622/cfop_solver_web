import { beforeEach, describe, expect, it } from "vitest";
import type { SolveHistoryEntry } from "./solveHistory";
import { canPreviewVideoSolve, isSameVideoSolveTarget, previewInspection, readVideoSolveTarget, videoSolveIdFromHash, videoSolvePreviewHref } from "./videoSolveLink";

function solve(overrides: Partial<SolveHistoryEntry> = {}): SolveHistoryEntry {
  return { id: "target", createdAt: 1000, input: "R U", inputKind: "scramble", elapsedMs: 12_340, inspectionMs: 0, penalty: "none", solution: "", moves: 0, note: "", tags: [], phaseSplits: [], eventId: "333", source: "manual", ...overrides };
}

beforeEach(() => localStorage.clear());

describe("links only to eligible timed solves", () => {
  it("uses a local fragment with an exact ID, not a server query", () => {
    const entry = solve({ id: "a #/?é" });
    const href = videoSolvePreviewHref(entry, []);
    expect(href).toBe("/video#solve=a%20%23%2F%3F%C3%A9");
    expect(videoSolveIdFromHash(href!.slice(6))).toBe(entry.id);
    expect(videoSolveIdFromHash("#s=share")).toBeNull();
    expect(videoSolveIdFromHash("#solve=%")).toBeNull();
  });

  it.each([
    { deletedAt: 1 }, { source: "video" }, { source: undefined }, { sessionId: "unknown-session" }, { eventId: "333oh" }, { penalty: "DNF" }, { penalty: "+2" },
    { inputKind: "state" }, { input: "" }, { input: "R R'" }, { input: "R x" }, { input: "nonsense" },
    { sessionId: "practice:gone" }, { tags: ["PLL-Ua"] }, { elapsedMs: 0 },
  ] as Partial<SolveHistoryEntry>[])("rejects ineligible target %o", patch => {
    expect(canPreviewVideoSolve(solve(patch), [])).toBe(false);
  });

  it("excludes even deleted known practice sessions", () => {
    const entry = solve({ sessionId: "session-a" });
    expect(canPreviewVideoSolve(entry, [{ id: "session-a", name: "practice", kind: "practice", eventId: "333", createdAt: 0, deletedAt: 20 }])).toBe(false);
  });

  it("resolves exact existing ID and rejects duplicate/deleted/stale targets", () => {
    const a = solve({ id: "a" }), b = solve({ id: "b", elapsedMs: 23_450 });
    localStorage.setItem("cfop-solve-history-v1", JSON.stringify([a, b]));
    expect(readVideoSolveTarget("b")).toMatchObject(b);
    expect(readVideoSolveTarget("missing")).toBeNull();
    expect(isSameVideoSolveTarget(b, readVideoSolveTarget("b"))).toBe(true);
    localStorage.setItem("cfop-solve-history-v1", JSON.stringify([a, { ...b, input: "F R" }]));
    expect(isSameVideoSolveTarget(b, readVideoSolveTarget("b"))).toBe(false);
    localStorage.setItem("cfop-solve-history-v1", JSON.stringify([b, { ...b, deletedAt: 25 }]));
    expect(readVideoSolveTarget("b")).toBeNull();
  });

  it("only accepts explicit whole-cube orientation syntax", () => {
    expect(previewInspection("")).toBe("");
    expect(previewInspection(" x  y' z2 ")).toBe("x y' z2");
    expect(previewInspection("R U")).toBeNull();
  });
});
